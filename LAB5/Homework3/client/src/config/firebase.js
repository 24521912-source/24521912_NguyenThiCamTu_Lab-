import {
  getApps,
  initializeApp,
} from 'firebase/app';

import {
  getAuth,
  GoogleAuthProvider,
} from 'firebase/auth';

const APP_NAME = 'homework3-client';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export function getFirebaseAuth() {
  const requiredFields = [
    'apiKey',
    'authDomain',
    'projectId',
    'appId',
  ];

  const hasMissingConfig = requiredFields.some(
    (field) =>
      typeof firebaseConfig[field] !== 'string' ||
      !firebaseConfig[field].trim() ||
      firebaseConfig[field].startsWith('YOUR_'),
  );

  if (hasMissingConfig) {
    throw new Error(
      'Firebase web configuration is incomplete.',
    );
  }

  const existingApp = getApps().find(
    (app) => app.name === APP_NAME,
  );

  const app =
    existingApp ||
    initializeApp(firebaseConfig, APP_NAME);

  return getAuth(app);
}

export function createGoogleProvider() {
  const provider = new GoogleAuthProvider();

  provider.setCustomParameters({
    prompt: 'select_account',
  });

  return provider;
}