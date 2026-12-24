import { FirebaseError } from 'firebase/app';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import { z } from 'zod';

import { getFirebaseAuth } from '../lib/firebase.ts';

const email = z.string().trim().pipe(z.email('Enter a valid email address.'));

export const signInSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') });
export const registerSchema = z.object({
  email,
  password: z.string().min(6, 'Use at least 6 characters.'),
});
export type Credentials = z.infer<typeof signInSchema>;

export async function signIn({ email, password }: Credentials): Promise<void> {
  await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function register({ email, password }: Credentials): Promise<void> {
  await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(getFirebaseAuth());
}

/** The SDK returns a valid ID token and refreshes it first when it is about to expire. */
export async function getIdToken(): Promise<string> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Sign in to continue.');
  return user.getIdToken();
}

export function describeAuthError(error: unknown): string {
  switch (error instanceof FirebaseError ? error.code : '') {
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return 'The email or password is incorrect.';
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
