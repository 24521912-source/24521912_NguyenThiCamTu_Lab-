import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

/** Resolves with the proven Firebase UID. Rejects with TokenExpiredError, or any other error if invalid. */
export type TokenVerifier = (idToken: string) => Promise<string>;

export class TokenExpiredError extends Error {
  constructor() {
    super('The ID token has expired.');
    this.name = 'TokenExpiredError';
  }
}

/**
 * Checks signature, expiry, issuer and audience. Google's public keys are enough for that,
 * so no service-account key is needed.
 */
export function createFirebaseTokenVerifier(projectId: string): TokenVerifier {
  const auth = getAuth(getApps()[0] ?? initializeApp({ projectId }));

  return async (idToken) => {
    const token = await auth.verifyIdToken(idToken).catch((error: unknown) => {
      const { code } = error as { code?: unknown };
      throw code === 'auth/id-token-expired' ? new TokenExpiredError() : error;
    });
    return token.uid;
  };
}
