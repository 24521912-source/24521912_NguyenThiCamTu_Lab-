import {
  applicationDefault,
  getApps,
  initializeApp,
} from 'firebase-admin/app';

import { getAuth } from 'firebase-admin/auth';

const APP_NAME = 'homework3-admin';

export function initializeFirebaseAdmin() {
  const projectId = process.env.FIREBASE_PROJECT_ID;

  if (typeof projectId !== 'string' || !projectId.trim()) {
    throw new Error('FIREBASE_PROJECT_ID is required.');
  }

  const existingApp = getApps().find(
    (app) => app.name === APP_NAME,
  );

  if (existingApp) {
    return existingApp;
  }

  return initializeApp(
    {
      credential: applicationDefault(),
      projectId,
    },
    APP_NAME,
  );
}

export function getFirebaseAdminAuth() {
  const app = initializeFirebaseAdmin();

  return getAuth(app);
}