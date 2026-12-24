import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import { TokenExpiredError } from './auth.types.ts';
import type { TokenVerifier } from './auth.types.ts';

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
    const name: unknown = token.name;

    return {
      uid: token.uid,
      name: (typeof name === 'string' && name.trim()) || token.email?.split('@')[0] || 'Member',
    };
  };
}
