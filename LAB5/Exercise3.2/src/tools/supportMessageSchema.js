/*
 * Input contract for the sendSupportMessage tool.
 *
 * The limits match the Exercise 2.2 Message model (roomId pattern and
 * 2000-character text) so the same payload is valid on both sides.
 * The JSON Schema is only a declaration for agents; validateSupportMessageInput
 * enforces the same rules at runtime.
 */

export const ROOM_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export const MAX_ROOM_ID_LENGTH = 64;
export const MAX_MESSAGE_LENGTH = 2000;

const ALLOWED_FIELDS = new Set(['roomId', 'message']);

export const supportMessageInputSchema = Object.freeze({
    type: 'object',
    properties: Object.freeze({
        roomId: Object.freeze({
            type: 'string',
            description:
                'Destination support room ID: 1-64 letters, digits, underscores or hyphens, starting with a letter or digit.',
            minLength: 1,
            maxLength: MAX_ROOM_ID_LENGTH,
            pattern: ROOM_ID_PATTERN.source,
        }),
        message: Object.freeze({
            type: 'string',
            description: `Plain-text message to post, 1-${MAX_MESSAGE_LENGTH} characters after trimming.`,
            minLength: 1,
            maxLength: MAX_MESSAGE_LENGTH,
        }),
    }),
    required: Object.freeze(['roomId', 'message']),
    additionalProperties: false,
});

function invalid(error) {
    return { ok: false, error };
}

/**
 * Validates untrusted tool or form input. Pure: no consent, no network.
 *
 * @param {unknown} input
 * @returns {{ ok: true, value: { roomId: string, message: string } } | { ok: false, error: string }}
 */
export function validateSupportMessageInput(input) {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
        return invalid('Input must be an object with "roomId" and "message" strings.');
    }

    const unexpected = Object.keys(input).filter((key) => !ALLOWED_FIELDS.has(key));

    if (unexpected.length > 0) {
        return invalid(`Unexpected field(s): ${unexpected.join(', ')}. Only "roomId" and "message" are accepted.`);
    }

    if (typeof input.roomId !== 'string') {
        return invalid('The "roomId" field must be a string.');
    }

    if (typeof input.message !== 'string') {
        return invalid('The "message" field must be a string.');
    }

    const roomId = input.roomId.trim();
    const message = input.message.trim();

    if (!ROOM_ID_PATTERN.test(roomId)) {
        return invalid(
            'The "roomId" field must be 1-64 letters, digits, underscores or hyphens and start with a letter or digit.',
        );
    }

    if (message === '') {
        return invalid('The "message" field must not be empty.');
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
        return invalid(`The "message" field must be at most ${MAX_MESSAGE_LENGTH} characters.`);
    }

    return { ok: true, value: Object.freeze({ roomId, message }) };
}
