import {
  validateTimeline,
} from './evidence.js';

export const TIMELINE_MATCHING_RULE =
  'exact-event-id';

export const TIMELINE_DIFFERENCE_RULE =
  'handcam-minus-ban-log';

function getDirection(differenceMilliseconds) {
  if (differenceMilliseconds > 0) {
    return 'handcam-later';
  }

  if (differenceMilliseconds < 0) {
    return 'handcam-earlier';
  }

  return 'same-time';
}

function createMatchedResult(
  banLogEvent,
  handcamEvent,
) {
  const differenceMilliseconds =
    Date.parse(handcamEvent.timestamp) -
    Date.parse(banLogEvent.timestamp);

  return {
    eventId: banLogEvent.eventId,

    status: 'matched',

    banLogTimestamp:
      banLogEvent.timestamp,

    handcamTimestamp:
      handcamEvent.timestamp,

    differenceMilliseconds,

    absoluteDifferenceMilliseconds:
      Math.abs(differenceMilliseconds),

    direction:
      getDirection(differenceMilliseconds),
  };
}

function createUnmatchedResult(
  eventId,
  banLogEvent,
  handcamEvent,
) {
  return {
    eventId,

    status: banLogEvent
      ? 'missing-handcam'
      : 'missing-ban-log',

    banLogTimestamp:
      banLogEvent?.timestamp ?? null,

    handcamTimestamp:
      handcamEvent?.timestamp ?? null,

    differenceMilliseconds: null,

    absoluteDifferenceMilliseconds: null,

    direction: null,
  };
}

function getComparisonStatus({
  matchedCount,
  unmatchedBanLogCount,
  unmatchedHandcamCount,
}) {
  const unmatchedCount =
    unmatchedBanLogCount +
    unmatchedHandcamCount;

  if (
    matchedCount === 0 &&
    unmatchedCount === 0
  ) {
    return 'unavailable';
  }

  if (matchedCount === 0) {
    return 'unmatched';
  }

  if (unmatchedCount > 0) {
    return 'partial';
  }

  return 'complete';
}

export function compareTimelineRecords(timeline) {
  validateTimeline(timeline);

  const banLogById = new Map(
    timeline.banLog.map(
      (event) => [event.eventId, event],
    ),
  );

  const handcamById = new Map(
    timeline.handcam.map(
      (event) => [event.eventId, event],
    ),
  );

  const eventIds = new Set([
    ...banLogById.keys(),
    ...handcamById.keys(),
  ]);

  const comparisons = [];

  let matchedCount = 0;
  let unmatchedBanLogCount = 0;
  let unmatchedHandcamCount = 0;

  for (const eventId of eventIds) {
    const banLogEvent =
      banLogById.get(eventId);

    const handcamEvent =
      handcamById.get(eventId);

    if (banLogEvent && handcamEvent) {
      comparisons.push(
        createMatchedResult(
          banLogEvent,
          handcamEvent,
        ),
      );

      matchedCount += 1;

      continue;
    }

    comparisons.push(
      createUnmatchedResult(
        eventId,
        banLogEvent,
        handcamEvent,
      ),
    );

    if (banLogEvent) {
      unmatchedBanLogCount += 1;
    } else {
      unmatchedHandcamCount += 1;
    }
  }

  const summary = {
    banLogCount: timeline.banLog.length,

    handcamCount: timeline.handcam.length,

    matchedCount,

    unmatchedBanLogCount,

    unmatchedHandcamCount,
  };

  return {
    status: getComparisonStatus(summary),

    matchingRule:
      TIMELINE_MATCHING_RULE,

    differenceRule:
      TIMELINE_DIFFERENCE_RULE,

    unit: 'ms',

    summary,

    comparisons,
  };
}