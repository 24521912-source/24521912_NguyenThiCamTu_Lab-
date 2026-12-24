import { FirebaseError, getApps, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import type { Auth } from 'firebase/auth';
import { z } from 'zod';

const nonEmpty = z.string().trim().min(1);

const FirebaseEnvSchema = z.object({
  VITE_FIREBASE_API_KEY: nonEmpty,
  VITE_FIREBASE_AUTH_DOMAIN: nonEmpty,
  VITE_FIREBASE_PROJECT_ID: nonEmpty,
  VITE_FIREBASE_APP_ID: nonEmpty,
  VITE_FIREBASE_AUTH_EMULATOR_URL: z.string().optional(),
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

  const auth = getAuth(
    initializeApp({
      apiKey: env.data.VITE_FIREBASE_API_KEY,
      authDomain: env.data.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.data.VITE_FIREBASE_PROJECT_ID,
      appId: env.data.VITE_FIREBASE_APP_ID,
    }),
  );
  const emulatorUrl = env.data.VITE_FIREBASE_AUTH_EMULATOR_URL;
  if (emulatorUrl) connectAuthEmulator(auth, emulatorUrl, { disableWarnings: true });
  return auth;
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function register(email: string, password: string): Promise<void> {
  await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(getFirebaseAuth());
}

export function describeAuthError(error: unknown): string {
  switch (error instanceof FirebaseError ? error.code : '') {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'The email or password is incorrect.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/weak-password':
      return 'Use at least 6 characters for the password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Try again later.';
    case 'auth/network-request-failed':
      return 'Network error. Check your connection and try again.';
    default:
      return 'Authentication failed. Please try again.';
  }
}
