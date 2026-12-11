import {
  getApps,
  initializeApp,
} from 'firebase/app';

import type {
  FirebaseOptions,
} from 'firebase/app';

import { getAuth } from 'firebase/auth';
import type { Auth } from 'firebase/auth';

function requireEnv(
  name: string,
  value: string | undefined,
): string {
  if (!value?.trim()) {
    throw new Error(
      `Missing Firebase configuration: ${name}.`,
    );
  }

  return value.trim();
}

export function readFirebaseConfig(): FirebaseOptions {
  return {
    apiKey: requireEnv(
      'VITE_FIREBASE_API_KEY',
      import.meta.env.VITE_FIREBASE_API_KEY,
    ),

    authDomain: requireEnv(
      'VITE_FIREBASE_AUTH_DOMAIN',
      import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    ),

    projectId: requireEnv(
      'VITE_FIREBASE_PROJECT_ID',
      import.meta.env.VITE_FIREBASE_PROJECT_ID,
    ),

    appId: requireEnv(
      'VITE_FIREBASE_APP_ID',
      import.meta.env.VITE_FIREBASE_APP_ID,
    ),
  };
}

export function getFirebaseAuth(): Auth {
  const existingApp = getApps().find(
    (app) => app.name === '[DEFAULT]',
  );

  const app =
    existingApp ??
    initializeApp(readFirebaseConfig());

  return getAuth(app);
}