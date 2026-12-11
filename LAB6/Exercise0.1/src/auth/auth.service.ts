import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
} from 'firebase/auth';

import type {
  UserCredential,
} from 'firebase/auth';

import { getFirebaseAuth } from '../config/firebase';

import {
  loginSchema,
  registrationSchema,
} from './auth.schemas';

import type {
  LoginCredentials,
  RegistrationPayload,
} from './auth.types';

export async function login(
  credentials: LoginCredentials,
): Promise<UserCredential> {
  const validated = loginSchema.parse(credentials);

  const auth = getFirebaseAuth();

  return signInWithEmailAndPassword(
    auth,
    validated.email,
    validated.password,
  );
}

export async function register(
  payload: RegistrationPayload,
): Promise<UserCredential> {
  const validated =
    registrationSchema.parse(payload);

  const auth = getFirebaseAuth();

  return createUserWithEmailAndPassword(
    auth,
    validated.email,
    validated.password,
  );
}

export async function logout(): Promise<void> {
  const auth = getFirebaseAuth();

  await firebaseSignOut(auth);
}