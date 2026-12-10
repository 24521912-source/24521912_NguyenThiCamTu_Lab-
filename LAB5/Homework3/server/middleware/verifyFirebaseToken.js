import {
  getFirebaseAdminAuth,
} from '../src/config/firebaseAdmin.js';

const INVALID_TOKEN_CODES = new Set([
  'auth/argument-error',
  'auth/invalid-argument',
  'auth/invalid-id-token',
  'auth/id-token-expired',
  'auth/id-token-revoked',
  'auth/user-disabled',
]);

function rejectAuthentication(res) {
  return res.status(401).json({
    error: 'UNAUTHORIZED',
    message: 'A valid Firebase ID token is required.',
  });
}

async function verifyWithFirebase(token) {
  return getFirebaseAdminAuth().verifyIdToken(token);
}

export function createVerifyFirebaseToken({
  verifyIdToken = verifyWithFirebase,
} = {}) {
  return async function verifyFirebaseToken(req, res, next) {
    const authorization = req.get('Authorization');

    if (typeof authorization !== 'string') {
      return rejectAuthentication(res);
    }

    const match = authorization.match(
      /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i,
    );

    if (!match) {
      return rejectAuthentication(res);
    }

    const token = match[1];

    try {
      const decodedToken = await verifyIdToken(token);

      if (
        typeof decodedToken?.uid !== 'string' ||
        !decodedToken.uid.trim()
      ) {
        return rejectAuthentication(res);
      }

      const displayName =
        typeof decodedToken.name === 'string'
          ? decodedToken.name.trim()
          : '';

      req.user = Object.freeze({
        uid: decodedToken.uid,
        name: displayName.slice(0, 120) || 'Chat User',
      });
    } catch (error) {
      if (INVALID_TOKEN_CODES.has(error?.code)) {
        return rejectAuthentication(res);
      }

      console.error('Firebase token verification is unavailable.');

      return res.status(503).json({
        error: 'AUTH_SERVICE_UNAVAILABLE',
        message: 'Authentication is temporarily unavailable.',
      });
    }

    return next();
  };
}

export const verifyFirebaseToken =
  createVerifyFirebaseToken();