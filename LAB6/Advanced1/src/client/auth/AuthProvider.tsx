import { onIdTokenChanged } from 'firebase/auth';
import { createContext, use, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { getFirebaseAuth } from './firebase.ts';

/** Bound to one account: its tokens stay the tokens of this user after an account switch. */
export interface Session {
  uid: string;
  email: string | null;
  getToken: (forceRefresh?: boolean) => Promise<string>;
}

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'error'; message: string }
  /** `tokenVersion` grows whenever Firebase issues a fresh token for the same session. */
  | { status: 'signed-in'; session: Session; tokenVersion: number };

const AuthContext = createContext<AuthState>({ status: 'loading' });

export const useAuth = () => use(AuthContext);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    try {
      return onIdTokenChanged(
        getFirebaseAuth(),
        (user) =>
          setState((current) => {
            if (!user) return { status: 'signed-out' };
            if (current.status === 'signed-in' && current.session.uid === user.uid) {
              return { ...current, tokenVersion: current.tokenVersion + 1 };
            }
            const session: Session = {
              uid: user.uid,
              email: user.email,
              getToken: (forceRefresh) => user.getIdToken(forceRefresh),
            };
            return { status: 'signed-in', session, tokenVersion: 0 };
          }),
        () => setState({ status: 'error', message: 'Unable to determine the sign-in status.' }),
      );
    } catch (error: unknown) {
      setState({ status: 'error', message: error instanceof Error ? error.message : 'Unable to start sign-in.' });
      return undefined;
    }
  }, []);

  return <AuthContext value={state}>{children}</AuthContext>;
}
