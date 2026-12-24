import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import type { TokenVerifier } from '../middleware/requireAuth.js';

/** Checks signature, expiry, issuer and audience of a Firebase ID token. */
export function createFirebaseTokenVerifier(projectId: string): TokenVerifier {
  const auth = getAuth(getApps()[0] ?? initializeApp({ projectId }));

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    const name: unknown = decoded.name;

    return {
      uid: decoded.uid,
      // Posts are public, so the full email address must not become the username.
      username: (typeof name === 'string' && name.trim()) || decoded.email?.split('@')[0] || 'Member',
    };
  };
}
