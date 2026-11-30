import { MESSAGE_LIMITS } from '../models/message.js';

const BEARER_PATTERN = /^Bearer ([A-Za-z0-9._-]+)$/;

export const FALLBACK_SENDER_NAME = 'Anonymous user';

const INVALID_TOKEN_CODES = new Set([
    'auth/argument-error',
    'auth/id-token-expired',
    'auth/id-token-revoked',
    'auth/invalid-id-token',
    'auth/user-disabled'
]);

function unauthorized(res, message) {
    return res.status(401).json({ error: message });
}

function senderNameFrom(decodedToken) {
    const name = typeof decodedToken.name === 'string' ? decodedToken.name.trim() : '';

    return (name || FALLBACK_SENDER_NAME).slice(0, MESSAGE_LIMITS.senderName);
}

export function createAuthMiddleware(auth) {
    return async function requireAuth(req, res, next) {
        const match = BEARER_PATTERN.exec(req.get('authorization') ?? '');

        if (!match) {
            return unauthorized(res, 'Missing or malformed Authorization header.');
        }

        let decodedToken;

        try {
            decodedToken = await auth.verifyIdToken(match[1]);
        } catch (error) {
            if (INVALID_TOKEN_CODES.has(error?.code)) {
                return unauthorized(res, 'Invalid or expired ID token.');
            }

            return next(error);
        }

        req.user = {
            uid: decodedToken.uid,
            name: senderNameFrom(decodedToken)
        };

        return next();
    };
}
