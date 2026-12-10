import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  isValidReelId,
  isValidTimestamp,
  validateProvenance,
  validateTelemetry,
  validateTimeline,
  validateEvidenceRecord,
  validateEvidenceCollection,
  calculateFpsStabilityPercent,
} from '../src/domain/evidence.js';

import {
  evidenceFixtures,
} from '../server/data/evidenceFixtures.js';

function createRecord() {
  return structuredClone(evidenceFixtures[0]);
}

describe('Evidence ID validation', () => {
  it('accepts valid reel identifiers', () => {
    expect(isValidReelId('reel-001')).toBe(true);
    expect(isValidReelId('event-001')).toBe(true);
  });

  it('rejects malformed reel identifiers', () => {
    expect(isValidReelId('')).toBe(false);
    expect(isValidReelId('../reel-001')).toBe(false);
    expect(isValidReelId('reel 001')).toBe(false);
    expect(isValidReelId(null)).toBe(false);
    expect(isValidReelId('a'.repeat(65))).toBe(false);
  });
});

describe('Timestamp validation', () => {
  it('accepts timestamps with explicit timezones', () => {
    expect(
      isValidTimestamp('2026-12-01T10:00:00+07:00'),
    ).toBe(true);

    expect(
      isValidTimestamp('2026-12-01T03:00:00Z'),
    ).toBe(true);
  });

  it('rejects timestamps without timezone information', () => {
    expect(
      isValidTimestamp('2026-12-01T10:00:00'),
    ).toBe(false);
  });

  it('rejects invalid calendar dates and times', () => {
    expect(
      isValidTimestamp('2026-02-30T10:00:00Z'),
    ).toBe(false);

    expect(
      isValidTimestamp('2026-12-01T25:00:00Z'),
    ).toBe(false);

    expect(
      isValidTimestamp('2026-12-01T10:00:00+99:00'),
    ).toBe(false);
  });
});

describe('Evidence provenance', () => {
  it('accepts clearly identified synthetic evidence', () => {
    const { provenance } = createRecord();

    expect(
      validateProvenance(provenance),
    ).toEqual(provenance);
  });

  it('rejects unknown provenance kinds', () => {
    expect(() =>
      validateProvenance({
        kind: 'unknown',
        source: 'Unknown source',
      }),
    ).toThrow(TypeError);
  });
});

describe('Telemetry validation', () => {
  it('accepts complete telemetry', () => {
    const { telemetry } = createRecord();

    expect(
      validateTelemetry(telemetry),
    ).toEqual(telemetry);
  });

  it('accepts unavailable telemetry', () => {
    expect(validateTelemetry(null)).toBeNull();
  });

  it('accepts explicitly missing measurements', () => {
    const { telemetry } = createRecord();

    telemetry.verticalRecoilAngleDegrees = null;

    expect(
      validateTelemetry(telemetry)
        .verticalRecoilAngleDegrees,
    ).toBeNull();
  });

  it('rejects negative desynchronization magnitudes', () => {
    const { telemetry } = createRecord();

    telemetry.desyncMilliseconds = -10;

    expect(() =>
      validateTelemetry(telemetry),
    ).toThrow(TypeError);
  });

  it('rejects invalid frame delta measurements', () => {
    const { telemetry } = createRecord();

    telemetry.frameDeltaMilliseconds = [
      16.5,
      -1,
      NaN,
    ];

    expect(() =>
      validateTelemetry(telemetry),
    ).toThrow(TypeError);
  });

  it('rejects unexpected telemetry fields', () => {
    const { telemetry } = createRecord();

    telemetry.unexpectedField = true;

    expect(() =>
      validateTelemetry(telemetry),
    ).toThrow(TypeError);
  });
});

describe('FPS stability calculation', () => {
  it('calculates 75 percent for the first fixture', () => {
    const { telemetry } = createRecord();

    expect(
      calculateFpsStabilityPercent(telemetry),
    ).toBe(75);
  });

  it('returns 100 percent when all samples are stable', () => {
    expect(
      calculateFpsStabilityPercent(
        evidenceFixtures[1].telemetry,
      ),
    ).toBe(100);
  });

  it('returns null when telemetry is unavailable', () => {
    expect(
      calculateFpsStabilityPercent(null),
    ).toBeNull();
  });

  it('returns null when the target FPS is unavailable', () => {
    const { telemetry } = createRecord();

    telemetry.targetFps = null;

    expect(
      calculateFpsStabilityPercent(telemetry),
    ).toBeNull();
  });

  it('returns zero when no frame intervals are stable', () => {
    const { telemetry } = createRecord();

    telemetry.frameDeltaMilliseconds = [40, 50];

    expect(
      calculateFpsStabilityPercent(telemetry),
    ).toBe(0);
  });
});

describe('Timeline validation', () => {
  it('accepts incomplete timeline data', () => {
    expect(
      validateTimeline({
        banLog: [],
        handcam: [],
      }),
    ).toEqual({
      banLog: [],
      handcam: [],
    });
  });

  it('accepts unmatched events for later comparison', () => {
    expect(
      validateTimeline(evidenceFixtures[1].timeline),
    ).toEqual(evidenceFixtures[1].timeline);
  });

  it('rejects duplicate event identifiers in one source', () => {
    const { timeline } = createRecord();

    timeline.banLog.push({
      ...timeline.banLog[0],
    });

    expect(() =>
      validateTimeline(timeline),
    ).toThrow('duplicate event ID');
  });
});

describe('Evidence record validation', () => {
  it('accepts all synthetic fixtures', () => {
    expect(
      validateEvidenceCollection(evidenceFixtures),
    ).toEqual(evidenceFixtures);
  });

  it('rejects duplicate evidence identifiers', () => {
    const record = createRecord();

    expect(() =>
      validateEvidenceCollection([
        record,
        structuredClone(record),
      ]),
    ).toThrow('Duplicate evidence ID');
  });

  it('rejects records without required fields', () => {
    const record = createRecord();

    delete record.title;

    expect(() =>
      validateEvidenceRecord(record),
    ).toThrow(TypeError);
  });
});