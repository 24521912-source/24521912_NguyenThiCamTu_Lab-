import { meSchema } from '@s3t/contracts';
import type { Me } from '@s3t/contracts';
import { onAuthStateChanged } from 'firebase/auth';
import { createContext, use, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { getFirebaseAuth } from '../lib/firebase.ts';
import { errorMessage, requestAsUser } from '../lib/http.ts';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  /** The role only decides which buttons are shown. The API checks it again. */
  | { status: 'signed-in'; uid: string; email: string | null; role: Me['role'] }
  | { status: 'error'; message: string };

const AuthContext = createContext<AuthState>({ status: 'loading' });

export const useAuth = () => use(AuthContext);

/** Owns the single auth listener. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let request = new AbortController();
    let unsubscribe = () => {};
    try {
      unsubscribe = onAuthStateChanged(
        getFirebaseAuth(),
        (user) => {
          request.abort();
          if (!user) {
            setState({ status: 'signed-out' });
            return;
          }
          const { signal } = (request = new AbortController());
          const member: AuthState = { status: 'signed-in', uid: user.uid, email: user.email, role: 'member' };
          setState(member);
          requestAsUser('GET', '/api/v2/me', meSchema, { signal }).then(
            ({ role }) => !signal.aborted && setState({ ...member, role }),
            () => {}, // The member view stays; moderator buttons are only a convenience.
          );
        },
        () => setState({ status: 'error', message: 'Unable to determine the sign-in status.' }),
      );
    } catch (error: unknown) {
      setState({ status: 'error', message: errorMessage(error) });
    }
    return () => {
      request.abort();
      unsubscribe();
    };
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}
