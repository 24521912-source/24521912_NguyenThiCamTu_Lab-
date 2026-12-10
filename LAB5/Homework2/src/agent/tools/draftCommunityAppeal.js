import {
  APPEAL_INPUT_SCHEMA,
  AppealError,
} from '../schemas/appealContract.js';

export const draftCommunityAppealDefinition =
  Object.freeze({
    name: 'draftCommunityAppeal',

    description:
      'Prepare and locally stage a community appeal draft using evidence references. Requires explicit human approval of the exact draft before staging. Synthetic evidence is for demonstration only. Never publishes or sends an appeal.',

    inputSchema: APPEAL_INPUT_SCHEMA,

    readOnlyHint: false,
  });

export function createDraftCommunityAppeal(
  workflow,
) {
  if (
    !workflow ||
    typeof workflow.requestFromAgent !==
      'function'
  ) {
    throw new TypeError(
      'A valid appeal workflow is required.',
    );
  }

  return async function draftCommunityAppeal(
    input,
    {
      client,
      signal,
    } = {},
  ) {
    if (signal?.aborted) {
      throw new AppealError(
        'REQUEST_CANCELLED',
        'The request was cancelled.',
      );
    }

    return workflow.requestFromAgent(
      input,
      {
        client,
        signal,
      },
    );
  };
}