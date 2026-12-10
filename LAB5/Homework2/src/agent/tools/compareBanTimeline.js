import {
  validateTimeline,
} from '../../domain/evidence.js';

import {
  compareTimelineRecords,
} from '../../domain/timelineComparison.js';

import {
  fetchTimeline,
} from '../../services/evidenceApi.js';

import {
  REEL_INPUT_SCHEMA,
  validateReelInput,
  validateReadEnvelope,
  invalidReadResponse,
} from '../schemas/readToolContract.js';

export const compareBanTimelineDefinition =
  Object.freeze({
    name: 'compareBanTimeline',

    description:
      'Compare available ban-log and handcam timestamps by matching event identifiers. Return source timestamps, signed time differences, unmatched events, data provenance, and limitations. Does not establish guilt or innocence or modify application state.',

    inputSchema: REEL_INPUT_SCHEMA,

    readOnlyHint: true,
  });

function validateTimelineResponse(
  payload,
  reelId,
) {
  validateReadEnvelope(
    payload,
    reelId,
  );

  try {
    validateTimeline(
      payload.timeline,
    );
  } catch {
    throw invalidReadResponse(
      'The evidence response contains invalid timeline records.',
    );
  }

  return payload;
}

function createLimitations(
  payload,
  comparison,
) {
  const limitations = new Set([
    ...payload.limitations,

    'Events are matched by exact event ID only.',

    'Time differences are calculated as handcam timestamp minus ban-log timestamp in milliseconds.',

    'Timestamp differences alone do not establish guilt or innocence.',
  ]);

  if (payload.provenance.kind === 'synthetic') {
    limitations.add(
      'Synthetic timeline records are not verified real-world evidence or official ban logs.',
    );
  } else {
    limitations.add(
      'External provenance alone does not establish authenticity.',
    );
  }

  if (
    comparison.status === 'partial' ||
    comparison.status === 'unmatched'
  ) {
    limitations.add(
      'Unmatched events do not have a calculated time difference.',
    );
  }

  if (comparison.status === 'unavailable') {
    limitations.add(
      'No timeline records are available for comparison.',
    );
  }

  return [...limitations];
}

export async function compareBanTimeline(
  input,
  { signal } = {},
) {
  const { reelId } =
    validateReelInput(input);

  const payload =
    await fetchTimeline(
      reelId,
      { signal },
    );

  const validatedPayload =
    validateTimelineResponse(
      payload,
      reelId,
    );

  const comparison =
    compareTimelineRecords(
      validatedPayload.timeline,
    );

  return {
    reelId: validatedPayload.reelId,

    provenance: validatedPayload.provenance,

    timeline: validatedPayload.timeline,

    comparison,

    limitations: createLimitations(
      validatedPayload,
      comparison,
    ),
  };
}