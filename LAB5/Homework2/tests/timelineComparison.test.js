import {
  describe,
  expect,
  it,
} from 'vitest';

import {
  compareTimelineRecords,
} from '../src/domain/timelineComparison.js';

import {
  evidenceFixtures,
} from '../server/data/evidenceFixtures.js';

function createEvent(
  eventId,
  timestamp,
) {
  return {
    eventId,
    timestamp,
    description: 'Synthetic test event.',
  };
}

describe('Timeline comparison', () => {
  it('calculates a positive timestamp difference', () => {
    const result =
      compareTimelineRecords(
        evidenceFixtures[0].timeline,
      );

    expect(result.status)
      .toBe('complete');

    expect(result.unit)
      .toBe('ms');

    expect(result.summary.matchedCount)
      .toBe(1);

    expect(result.comparisons[0])
      .toMatchObject({
        eventId: 'event-001',
        status: 'matched',
        differenceMilliseconds: 250,
        absoluteDifferenceMilliseconds: 250,
        direction: 'handcam-later',
      });
  });

  it('compares equivalent timestamps across different timezones', () => {
    const result =
      compareTimelineRecords({
        banLog: [
          createEvent(
            'event-001',
            '2026-12-01T10:00:00+07:00',
          ),
        ],

        handcam: [
          createEvent(
            'event-001',
            '2026-12-01T03:00:00Z',
          ),
        ],
      });

    expect(result.comparisons[0])
      .toMatchObject({
        differenceMilliseconds: 0,
        absoluteDifferenceMilliseconds: 0,
        direction: 'same-time',
      });
  });

  it('calculates a negative timestamp difference', () => {
    const result =
      compareTimelineRecords({
        banLog: [
          createEvent(
            'event-001',
            '2026-12-01T10:00:01+07:00',
          ),
        ],

        handcam: [
          createEvent(
            'event-001',
            '2026-12-01T10:00:00.500+07:00',
          ),
        ],
      });

    expect(result.comparisons[0])
      .toMatchObject({
        differenceMilliseconds: -500,
        absoluteDifferenceMilliseconds: 500,
        direction: 'handcam-earlier',
      });
  });

  it('does not compare events with different identifiers', () => {
    const result =
      compareTimelineRecords(
        evidenceFixtures[1].timeline,
      );

    expect(result.status)
      .toBe('unmatched');

    expect(result.summary)
      .toEqual({
        banLogCount: 1,
        handcamCount: 1,
        matchedCount: 0,
        unmatchedBanLogCount: 1,
        unmatchedHandcamCount: 1,
      });

    expect(result.comparisons)
      .toHaveLength(2);

    expect(result.comparisons[0])
      .toMatchObject({
        eventId: 'event-002',
        status: 'missing-handcam',
        handcamTimestamp: null,
        differenceMilliseconds: null,
        direction: null,
      });

    expect(result.comparisons[1])
      .toMatchObject({
        eventId: 'event-003',
        status: 'missing-ban-log',
        banLogTimestamp: null,
        differenceMilliseconds: null,
        direction: null,
      });
  });

  it('handles both matched and unmatched events', () => {
    const timeline = {
      banLog: [
        createEvent(
          'event-001',
          '2026-12-01T10:00:00Z',
        ),

        createEvent(
          'event-002',
          '2026-12-01T10:00:01Z',
        ),
      ],

      handcam: [
        createEvent(
          'event-003',
          '2026-12-01T10:00:02Z',
        ),

        createEvent(
          'event-001',
          '2026-12-01T10:00:00.100Z',
        ),
      ],
    };

    const result =
      compareTimelineRecords(timeline);

    expect(result.status)
      .toBe('partial');

    expect(result.summary)
      .toEqual({
        banLogCount: 2,
        handcamCount: 2,
        matchedCount: 1,
        unmatchedBanLogCount: 1,
        unmatchedHandcamCount: 1,
      });

    expect(result.comparisons[0])
      .toMatchObject({
        eventId: 'event-001',
        differenceMilliseconds: 100,
      });
  });

  it('returns unavailable for empty timeline sources', () => {
    const result =
      compareTimelineRecords({
        banLog: [],
        handcam: [],
      });

    expect(result.status)
      .toBe('unavailable');

    expect(result.comparisons)
      .toEqual([]);

    expect(result.summary.matchedCount)
      .toBe(0);
  });

  it('handles missing records from one source', () => {
    const result =
      compareTimelineRecords({
        banLog: [
          createEvent(
            'event-001',
            '2026-12-01T10:00:00Z',
          ),
        ],

        handcam: [],
      });

    expect(result.status)
      .toBe('unmatched');

    expect(result.comparisons[0])
      .toMatchObject({
        status: 'missing-handcam',
        handcamTimestamp: null,
        differenceMilliseconds: null,
        absoluteDifferenceMilliseconds: null,
      });
  });

  it('rejects duplicate event IDs', () => {
    const event = createEvent(
      'event-001',
      '2026-12-01T10:00:00Z',
    );

    expect(() =>
      compareTimelineRecords({
        banLog: [
          event,
          { ...event },
        ],

        handcam: [],
      }),
    ).toThrow('duplicate event ID');
  });

  it('does not modify source timeline records', () => {
    const timeline = structuredClone(
      evidenceFixtures[0].timeline,
    );

    const before =
      structuredClone(timeline);

    const first =
      compareTimelineRecords(timeline);

    const second =
      compareTimelineRecords(timeline);

    expect(timeline)
      .toEqual(before);

    expect(first)
      .toEqual(second);
  });
});