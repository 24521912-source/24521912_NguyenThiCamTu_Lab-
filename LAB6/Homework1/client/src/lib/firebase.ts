import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { z } from 'zod';

const nonEmpty = z.string().trim().min(1);

const FirebaseEnvSchema = z.object({
  VITE_FIREBASE_API_KEY: nonEmpty,
  VITE_FIREBASE_AUTH_DOMAIN: nonEmpty,
  VITE_FIREBASE_PROJECT_ID: nonEmpty,
  VITE_FIREBASE_APP_ID: nonEmpty,
});

/** Returns the one Auth instance; throws a message naming the missing variables. */
export function getFirebaseAuth(): Auth {
  const existing = getApps()[0];
  if (existing) return getAuth(existing);

  const env = FirebaseEnvSchema.safeParse(import.meta.env);
  if (!env.success) {
    const names = [...new Set(env.error.issues.map((issue) => issue.path.join('.')))];
    throw new Error(`Missing Firebase configuration: ${names.join(', ')}`);
  }

  return getAuth(
    initializeApp({
      apiKey: env.data.VITE_FIREBASE_API_KEY,
      authDomain: env.data.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.data.VITE_FIREBASE_PROJECT_ID,
      appId: env.data.VITE_FIREBASE_APP_ID,
    }),
  );
}
