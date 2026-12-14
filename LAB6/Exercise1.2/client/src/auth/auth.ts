import { getApps, initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword, signOut as firebaseSignOut } from 'firebase/auth';
import type { Auth } from 'firebase/auth';

import { readFirebaseConfig } from '../config/env';

export class NotAuthenticatedError extends Error {
  constructor() {
    super('You must be signed in to upload media.');
    this.name = 'NotAuthenticatedError';
  }
}

export function getFirebaseAuth(): Auth {
  const app = getApps()[0] ?? initializeApp(readFirebaseConfig());
  return getAuth(app);
}

export async function signIn(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(getFirebaseAuth());
}

/** Fresh Firebase ID token for the signed-in user; the SDK refreshes it when it is near expiry. */
export async function getIdToken(): Promise<string> {
  const user = getFirebaseAuth().currentUser;

  if (!user) {
    throw new NotAuthenticatedError();
  }

  return user.getIdToken();
}
