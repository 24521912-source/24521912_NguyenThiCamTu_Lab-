
import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';

import { getFirebaseAuth } from '../config/firebase';
import type { AuthState } from './auth.types';

const initialState: AuthState = {
  status: 'loading',
  user: null,
  error: null,
};

export function useAuth(): AuthState {
  const [state, setState] =
    useState<AuthState>(initialState);

  useEffect(() => {
    try {
      const auth = getFirebaseAuth();

      const unsubscribe = onAuthStateChanged(
        auth,

        (user) => {
          if (user) {
            setState({
              status: 'signed-in',
              user: {
                uid: user.uid,
                email: user.email,
              },
              error: null,
            });

            return;
          }

          setState({
            status: 'signed-out',
            user: null,
            error: null,
          });
        },

        () => {
          setState({
            status: 'error',
            user: null,
            error:
              'Unable to determine authentication status.',
          });
        },
      );

      return () => {
        unsubscribe();
      };
    } catch (error: unknown) {
      setState({
        status: 'error',
        user: null,
        error:
          error instanceof Error
            ? error.message
            : 'Unable to initialize authentication.',
      });

      return undefined;
    }
  }, []);

  return state;
}