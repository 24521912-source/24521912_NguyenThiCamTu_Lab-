import { onAuthStateChanged } from 'firebase/auth';
import { useEffect, useState } from 'react';

import { getFirebaseAuth } from './auth';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; email: string | null }
  | { status: 'error'; message: string };

export function useAuthUser(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    try {
      return onAuthStateChanged(
        getFirebaseAuth(),
        (user) => setState(user ? { status: 'signed-in', email: user.email } : { status: 'signed-out' }),
        () => setState({ status: 'error', message: 'Unable to determine authentication status.' }),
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
