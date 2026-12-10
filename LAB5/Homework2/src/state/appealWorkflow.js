import {
  AppealError,
  validateAppealInput,
} from '../agent/schemas/appealContract.js';

import {
  queryEvidenceTelemetry,
} from '../agent/tools/queryEvidenceTelemetry.js';

import {
  compareBanTimeline,
} from '../agent/tools/compareBanTimeline.js';

function deepFreeze(value) {
  if (
    value !== null &&
    typeof value === 'object'
  ) {
    for (const child of Object.values(value)) {
      deepFreeze(child);
    }

    Object.freeze(value);
  }

  return value;
}

function ensureNotAborted(signal) {
  if (signal?.aborted) {
    throw new AppealError(
      'REQUEST_CANCELLED',
      'The request was cancelled.',
    );
  }
}

function ensureDemoSource(result) {
  if (
    result.provenance.kind !== 'synthetic'
  ) {
    throw new AppealError(
      'UNVERIFIED_EVIDENCE',
      'External evidence has not been independently verified.',
    );
  }
}

function formatMeasurement(value, unit) {
  return value === null
    ? 'Unavailable'
    : `${value} ${unit}`;
}

async function prepareCandidate(
  input,
  signal,
) {
  const {
    reelId,
    verifiedData,
  } = input;

  let telemetry = null;

  const timelineEvents = [];

  if (verifiedData.includeTelemetry) {
    const result =
      await queryEvidenceTelemetry(
        { reelId },
        { signal },
      );

    ensureNotAborted(signal);

    ensureDemoSource(result);

    const sourceTelemetry =
      result.telemetry;

    if (
      sourceTelemetry === null ||
      Object.values(sourceTelemetry)
        .every(
          (value) => value === null,
        )
    ) {
      throw new AppealError(
        'EVIDENCE_UNAVAILABLE',
        'The requested telemetry is unavailable.',
      );
    }

    telemetry = {
      provenance: result.provenance,

      targetFps:
        sourceTelemetry.targetFps,

      fpsStabilityPercent:
        result.fpsStabilityPercent,

      verticalRecoilAngleDegrees:
        sourceTelemetry.verticalRecoilAngleDegrees,

      desyncMilliseconds:
        sourceTelemetry.desyncMilliseconds,
    };
  }

  if (
    verifiedData.timelineEventIds.length > 0
  ) {
    const result =
      await compareBanTimeline(
        { reelId },
        { signal },
      );

    ensureNotAborted(signal);

    ensureDemoSource(result);

    for (
      const eventId of
      verifiedData.timelineEventIds
    ) {
      const comparison =
        result.comparison.comparisons.find(
          (item) =>
            item.eventId === eventId &&
            item.status === 'matched',
        );

      if (!comparison) {
        throw new AppealError(
          'UNVERIFIED_EVIDENCE',
          `No matching timeline evidence exists for ${eventId}.`,
        );
      }

      timelineEvents.push({
        eventId,

        provenance:
          result.provenance,

        banLogTimestamp:
          comparison.banLogTimestamp,

        handcamTimestamp:
          comparison.handcamTimestamp,

        differenceMilliseconds:
          comparison.differenceMilliseconds,
      });
    }
  }

  const lines = [
    'DEMONSTRATION ONLY',
    '',
    `Evidence reference: ${reelId}`,
    '',
    'This synthetic example illustrates a request for manual evidence review.',
  ];

  if (telemetry) {
    lines.push(
      '',
      'Telemetry observations:',
      `Target FPS: ${formatMeasurement(
        telemetry.targetFps,
        'fps',
      )}`,
      `FPS stability: ${formatMeasurement(
        telemetry.fpsStabilityPercent,
        '%',
      )}`,
      `Vertical recoil angle: ${formatMeasurement(
        telemetry.verticalRecoilAngleDegrees,
        'degrees',
      )}`,
      `Desynchronization: ${formatMeasurement(
        telemetry.desyncMilliseconds,
        'ms',
      )}`,
    );
  }

  if (timelineEvents.length > 0) {
    lines.push(
      '',
      'Timeline observations:',
    );

    for (
      const event of timelineEvents
    ) {
      lines.push(
        `Event: ${event.eventId}`,
        `Ban log: ${event.banLogTimestamp}`,
        `Handcam: ${event.handcamTimestamp}`,
        `Time difference: ${event.differenceMilliseconds} ms (handcam minus ban log)`,
      );
    }
  }

  lines.push(
    '',
    'These observations are synthetic and do not establish guilt or innocence.',
    'No real appeal should be submitted using this demonstration data.',
  );

  return deepFreeze({
    reelId,

    mode: 'synthetic-demo',

    verifiedData,

    telemetry,

    timelineEvents,

    text: lines.join('\n'),
  });
}

function createConfirmationMessage(candidate) {
  return [
    'Stage this local demonstration appeal draft?',
    '',
    candidate.text,
    '',
    'Approval only saves a local draft.',
    'Nothing will be published or sent.',
  ].join('\n');
}

async function requestAgentApproval(
  client,
  candidate,
  confirmDraft,
  signal,
) {
  if (
    typeof client?.requestUserInteraction !==
      'function'
  ) {
    throw new AppealError(
      'CONSENT_UNAVAILABLE',
      'The agent runtime does not support user interaction.',
    );
  }

  let interactionOpen = true;
  let callbackCalled = false;
  let approvedInsideCallback = false;

  try {
    const result =
      await client.requestUserInteraction(
        async () => {
          if (
            !interactionOpen ||
            callbackCalled ||
            signal?.aborted
          ) {
            return false;
          }

          callbackCalled = true;

          const approved =
            await confirmDraft(
              createConfirmationMessage(
                candidate,
              ),
            );

          approvedInsideCallback =
            interactionOpen &&
            !signal?.aborted &&
            approved === true;

          return approvedInsideCallback;
        },
      );

    return (
      callbackCalled &&
      approvedInsideCallback &&
      result === true
    );
  } finally {
    interactionOpen = false;
  }
}

export function createAppealWorkflow({
  confirmDraft = (message) =>
    window.confirm(message),

  now = Date.now,
} = {}) {
  let drafts = Object.freeze([]);

  let requestPending = false;
  let nextId = 1;

  const listeners = new Set();

  const stagedCandidates = new Map();

  function getSnapshot() {
    return drafts;
  }

  function subscribe(listener) {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  }

  function notifyListeners() {
    for (const listener of listeners) {
      try {
        listener();
      } catch (error) {
        console.error(
          'Draft subscriber failed:',
          error,
        );
      }
    }
  }

  async function requestDraft(
    input,
    {
      client,
      signal,
      source,
    },
  ) {
    const validatedInput =
      validateAppealInput(input);

    ensureNotAborted(signal);

    if (
      source === 'agent' &&
      typeof client?.requestUserInteraction !==
        'function'
    ) {
      throw new AppealError(
        'CONSENT_UNAVAILABLE',
        'The agent runtime does not support user interaction.',
      );
    }

    if (requestPending) {
      throw new AppealError(
        'REQUEST_IN_PROGRESS',
        'Another appeal request is in progress.',
      );
    }

    requestPending = true;

    try {
      const candidate =
        await prepareCandidate(
          validatedInput,
          signal,
        );

      ensureNotAborted(signal);

      const fingerprint =
        JSON.stringify(candidate);

      const existing =
        stagedCandidates.get(
          fingerprint,
        );

      if (existing) {
        return {
          status: 'already-staged',
          draft: existing,
        };
      }

      let approved;

      try {
        if (source === 'agent') {
          approved =
            await requestAgentApproval(
              client,
              candidate,
              confirmDraft,
              signal,
            );
        } else {
          approved =
            await confirmDraft(
              createConfirmationMessage(
                candidate,
              ),
            );
        }
      } catch {
        throw new AppealError(
          'CONSENT_FAILED',
          'The approval interaction failed.',
        );
      }

      ensureNotAborted(signal);

      if (approved !== true) {
        return {
          status: 'cancelled',
          draft: null,
        };
      }

      const draft = deepFreeze({
        id: `draft-${nextId}`,

        createdAt:
          new Date(now()).toISOString(),

        ...candidate,
      });

      // Commit point: no await between
      // the final approval check and staging.
      nextId += 1;

      drafts = Object.freeze([
        ...drafts,
        draft,
      ]);

      stagedCandidates.set(
        fingerprint,
        draft,
      );

      notifyListeners();

      return {
        status: 'staged',
        draft,
      };
    } finally {
      requestPending = false;
    }
  }

  function requestFromHuman(
    input,
    { signal } = {},
  ) {
    return requestDraft(
      input,
      {
        signal,
        source: 'human',
      },
    );
  }

  function requestFromAgent(
    input,
    { client, signal } = {},
  ) {
    return requestDraft(
      input,
      {
        client,
        signal,
        source: 'agent',
      },
    );
  }

  return Object.freeze({
    getSnapshot,
    subscribe,
    requestFromHuman,
    requestFromAgent,
  });
}