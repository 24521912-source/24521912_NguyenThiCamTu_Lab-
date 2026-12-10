export const FPS_STABILITY_TOLERANCE_MS = 2;

export function isValidReelId(value) {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 64 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  );
}

export function isValidTimestamp(value) {
  if (typeof value !== 'string') {
    return false;
  }

  const pattern =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;

  const match = value.match(pattern);

  if (!match) {
    return false;
  }

  const [, year, month, day, hour, minute, second] =
    match.map(Number);

  const isLeapYear =
    year % 4 === 0 &&
    (year % 100 !== 0 || year % 400 === 0);

  const daysPerMonth = [
    31,
    isLeapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];

  if (
    year < 1 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysPerMonth[month - 1] ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return false;
  }

  return Number.isFinite(Date.parse(value));
}

function assertObject(value, field) {
  if (
    value === null ||
    typeof value !== 'object' ||
    Array.isArray(value)
  ) {
    throw new TypeError(`${field} must be an object.`);
  }
}

function assertExactKeys(value, expectedKeys, field) {
  assertObject(value, field);

  const actualKeys = Object.keys(value);

  const hasExpectedKeys = expectedKeys.every(
    (key) => Object.hasOwn(value, key),
  );

  if (
    actualKeys.length !== expectedKeys.length ||
    !hasExpectedKeys
  ) {
    throw new TypeError(
      `${field} contains missing or unexpected fields.`,
    );
  }
}

function assertText(value, field, maxLength = 500) {
  if (
    typeof value !== 'string' ||
    value.trim().length === 0 ||
    value.length > maxLength
  ) {
    throw new TypeError(
      `${field} must be a non-empty string of at most ${maxLength} characters.`,
    );
  }
}

function assertNullableNumber(
  value,
  field,
  minimum = 0,
  maximum = Infinity,
) {
  if (value === null) {
    return;
  }

  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < minimum ||
    value > maximum
  ) {
    throw new TypeError(
      `${field} must be null or a finite number within its valid range.`,
    );
  }
}

export function validateProvenance(provenance) {
  assertExactKeys(
    provenance,
    ['kind', 'source'],
    'provenance',
  );

  if (!['synthetic', 'external'].includes(provenance.kind)) {
    throw new TypeError('Invalid evidence provenance kind.');
  }

  assertText(provenance.source, 'provenance.source', 200);

  return provenance;
}

export function validateTelemetry(telemetry) {
  if (telemetry === null) {
    return telemetry;
  }

  assertExactKeys(
    telemetry,
    [
      'targetFps',
      'frameDeltaMilliseconds',
      'verticalRecoilAngleDegrees',
      'desyncMilliseconds',
    ],
    'telemetry',
  );

  assertNullableNumber(
    telemetry.targetFps,
    'targetFps',
    Number.MIN_VALUE,
  );

  assertNullableNumber(
    telemetry.verticalRecoilAngleDegrees,
    'verticalRecoilAngleDegrees',
    0,
    180,
  );

  assertNullableNumber(
    telemetry.desyncMilliseconds,
    'desyncMilliseconds',
  );

  const samples = telemetry.frameDeltaMilliseconds;

  if (samples !== null) {
    if (
      !Array.isArray(samples) ||
      samples.length === 0 ||
      !samples.every(
        (sample) =>
          typeof sample === 'number' &&
          Number.isFinite(sample) &&
          sample > 0,
      )
    ) {
      throw new TypeError(
        'frameDeltaMilliseconds must contain positive finite numbers.',
      );
    }
  }

  return telemetry;
}

function validateTimelineEntries(entries, field) {
  if (!Array.isArray(entries)) {
    throw new TypeError(`${field} must be an array.`);
  }

  const eventIds = new Set();

  for (const entry of entries) {
    assertExactKeys(
      entry,
      ['eventId', 'timestamp', 'description'],
      field,
    );

    if (!isValidReelId(entry.eventId)) {
      throw new TypeError(`${field} contains an invalid event ID.`);
    }

    if (!isValidTimestamp(entry.timestamp)) {
      throw new TypeError(
        `${field} contains an invalid timestamp.`,
      );
    }

    assertText(entry.description, `${field}.description`);

    if (eventIds.has(entry.eventId)) {
      throw new TypeError(
        `${field} contains a duplicate event ID.`,
      );
    }

    eventIds.add(entry.eventId);
  }

  return entries;
}

export function validateTimeline(timeline) {
  assertExactKeys(
    timeline,
    ['banLog', 'handcam'],
    'timeline',
  );

  validateTimelineEntries(timeline.banLog, 'banLog');
  validateTimelineEntries(timeline.handcam, 'handcam');

  return timeline;
}

export function validateEvidenceRecord(record) {
  assertExactKeys(
    record,
    [
      'id',
      'title',
      'description',
      'provenance',
      'telemetry',
      'timeline',
    ],
    'evidence',
  );

  if (!isValidReelId(record.id)) {
    throw new TypeError('Invalid evidence ID.');
  }

  assertText(record.title, 'title', 120);
  assertText(record.description, 'description');

  validateProvenance(record.provenance);
  validateTelemetry(record.telemetry);
  validateTimeline(record.timeline);

  return record;
}

export function validateEvidenceCollection(records) {
  if (!Array.isArray(records)) {
    throw new TypeError(
      'Evidence collection must be an array.',
    );
  }

  const ids = new Set();

  for (const record of records) {
    validateEvidenceRecord(record);

    if (ids.has(record.id)) {
      throw new TypeError('Duplicate evidence ID.');
    }

    ids.add(record.id);
  }

  return records;
}

export function calculateFpsStabilityPercent(telemetry) {
  validateTelemetry(telemetry);

  if (
    telemetry === null ||
    telemetry.targetFps === null ||
    telemetry.frameDeltaMilliseconds === null
  ) {
    return null;
  }

  const targetFrameDelta = 1000 / telemetry.targetFps;

  const samples = telemetry.frameDeltaMilliseconds;

  const stableSamples = samples.filter(
    (sample) =>
      Math.abs(sample - targetFrameDelta) <=
      FPS_STABILITY_TOLERANCE_MS,
  );

  return Number(
    ((stableSamples.length / samples.length) * 100).toFixed(2),
  );
}