import { DATASET_NOTICE } from '../data/evidenceClips';
import { queryClips } from '../services/queryClips';

/*
 * WebMCP tool definition for searchEvidenceClips.
 *
 * Verified against (checked 2026-11-30):
 * - W3C WebML CG draft "WebMCP", Draft Community Group Report, 29 November 2026
 *   https://webmachinelearning.github.io/webmcp/
 * - Chrome for Developers, "Agentic JavaScript Tools"
 *   https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/agentic-javascript-tools
 *
 * Shape follows the ModelContextTool dictionary:
 * { name, description, inputSchema, execute(input, { signal }), annotations }.
 * The execute callback may return any JSON-serializable value.
 */

export const EVIDENCE_TOOL_NAME = 'searchEvidenceClips';
export const MAX_PLAYER_LENGTH = 64;

const inputSchema = Object.freeze({
    type: 'object',
    properties: Object.freeze({
        player: Object.freeze({
            type: 'string',
            description:
                'Player name to search for. Trimmed and matched case-insensitively as a partial match.',
            minLength: 1,
            maxLength: MAX_PLAYER_LENGTH,
        }),
    }),
    required: Object.freeze(['player']),
    additionalProperties: false,
});

/**
 * Runtime validation. The input schema is only a declaration, so the
 * tool checks its input again before running the query.
 *
 * @param {unknown} input
 * @returns {{ ok: true, player: string } | { ok: false, error: string }}
 */
export function validateEvidenceToolInput(input) {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        return { ok: false, error: 'Input must be an object with a "player" string.' };
    }

    if (typeof input.player !== 'string') {
        return { ok: false, error: 'The "player" field must be a string.' };
    }

    const player = input.player.trim();

    if (player === '') {
        return { ok: false, error: 'The "player" field must not be empty.' };
    }

    if (player.length > MAX_PLAYER_LENGTH) {
        return {
            ok: false,
            error: `The "player" field must be at most ${MAX_PLAYER_LENGTH} characters.`,
        };
    }

    return { ok: true, player };
}

/**
 * Read-only execution. It only reads the local dataset through
 * queryClips and never writes to application state, storage or the
 * network.
 *
 * Recoverable problems are returned as { error } because Chrome does
 * not forward thrown error messages to the agent. Only cancellation is
 * re-thrown.
 */
async function execute(input, options = {}) {
    const { signal } = options;

    if (signal?.aborted) {
        throw signal.reason;
    }

    const validation = validateEvidenceToolInput(input);

    if (!validation.ok) {
        return { error: validation.error };
    }

    const clips = queryClips(validation.player);

    return {
        player: validation.player,
        count: clips.length,
        clips,
        notice: DATASET_NOTICE,
    };
}

export const evidenceTool = Object.freeze({
    name: EVIDENCE_TOOL_NAME,
    description:
        'Search fictional FPS telemetry and handcam evidence clips by player name. ' +
        'Read-only: returns matching clip records and never changes any data.',
    inputSchema,
    annotations: Object.freeze({ readOnlyHint: true }),
    execute,
});
