import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import type { TokenVerifier } from '../middleware/auth.js';

/**
 * ID-token verification only needs the project ID: Firebase Admin checks the
 * signature against Google's public keys, so no service-account secret is required.
 */
export function createFirebaseTokenVerifier(projectId: string): TokenVerifier {
  const app = getApps()[0] ?? initializeApp({ projectId });
  const auth = getAuth(app);

  return async (idToken) => {
    const decoded = await auth.verifyIdToken(idToken);
    const name: unknown = decoded.name;

    return {
      uid: decoded.uid,
      username: typeof name === 'string' && name.trim() ? name : (decoded.email ?? decoded.uid),
    };
  };
}
