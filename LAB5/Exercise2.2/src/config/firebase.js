import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

// verifyIdToken only needs the project ID to check the token audience and
// Google's public signing keys, so no service account key is required here.
export function getFirebaseAuth(projectId) {
    const app = getApps()[0] ?? initializeApp({ projectId });

    return getAuth(app);
}
