import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';

import { getFirebaseAuth } from '../lib/firebase';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; uid: string; email: string | null }
  | { status: 'error'; message: string };

/** Owns the single auth listener. Call it once, in App. */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    try {
      return onAuthStateChanged(
        getFirebaseAuth(),
        (user) =>
          setState(user ? { status: 'signed-in', uid: user.uid, email: user.email } : { status: 'signed-out' }),
        () => setState({ status: 'error', message: 'Unable to determine the sign-in status.' }),
      );
    } catch (error: unknown) {
      setState({
        status: 'error',
        message: error instanceof Error ? error.message : 'Unable to initialize authentication.',
      });
      return undefined;
    }
  }, []);

  return state;
}
