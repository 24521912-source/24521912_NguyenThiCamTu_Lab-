import { evidenceClips } from '../data/evidenceClips';

/**
 * Normalizes a player query.
 *
 * @param {unknown} player
 * @returns {string} The trimmed, lower-cased query, or an empty string
 * when the input is not a usable string.
 */
export function normalizePlayerQuery(player) {
    if (typeof player !== 'string') {
        return '';
    }

    return player.trim().toLowerCase();
}

function copyClip(clip) {
    return {
        ...clip,
        telemetry: { ...clip.telemetry },
    };
}

/**
 * Read-only evidence search.
 *
 * Contract:
 * - Input: a player name. It is trimmed and matched case-insensitively
 *   as a partial (substring) match against each clip's player field.
 * - Empty, whitespace-only, non-string and unknown queries return [].
 * - Output: a new array of plain, JSON-serializable clip copies.
 * - The source dataset is never modified.
 *
 * @param {unknown} player
 * @param {ReadonlyArray<object>} [clips]
 * @returns {object[]}
 */
export function queryClips(player, clips = evidenceClips) {
    const query = normalizePlayerQuery(player);

    if (query === '') {
        return [];
    }

    return clips
        .filter((clip) => clip.player.toLowerCase().includes(query))
        .map(copyClip);
}
