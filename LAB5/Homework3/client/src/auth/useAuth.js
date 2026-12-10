import {
  useEffect,
  useState,
} from 'react';

import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';

import {
  getFirebaseAuth,
  createGoogleProvider,
} from '../config/firebase.js';

function getAuthErrorMessage(error) {
  switch (error?.code) {
    case 'auth/popup-closed-by-user':
      return 'The sign-in window was closed.';

    case 'auth/popup-blocked':
      return 'Allow popups and try signing in again.';

    case 'auth/unauthorized-domain':
      return 'This domain is not authorized in Firebase.';

    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled.';

    case 'auth/network-request-failed':
      return 'A network error occurred. Please try again.';

    default:
      return 'Authentication failed. Please check your configuration and try again.';
  }
}

export function useAuth() {
  const [session, setSession] = useState({
    user: null,
    loading: true,
    error: '',
  });

  const [action, setAction] = useState({
    pending: false,
    error: '',
  });

  useEffect(() => {
    let active = true;
    let unsubscribe;

    async function subscribeToAuth() {
      try {
        const auth = await Promise.resolve()
          .then(() => getFirebaseAuth());

        if (!active) {
          return;
        }

        unsubscribe = onAuthStateChanged(
          auth,
          (user) => {
            if (active) {
              setSession({
                user,
                loading: false,
                error: '',
              });
            }
          },
          (error) => {
            if (active) {
              setSession({
                user: null,
                loading: false,
                error: getAuthErrorMessage(error),
              });
            }
          },
        );
      } catch {
        if (active) {
          setSession({
            user: null,
            loading: false,
            error: 'Firebase authentication configuration is unavailable.',
          });
        }
      }
    }

    subscribeToAuth();

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  async function runAuthAction(operation) {
    setAction({
      pending: true,
      error: '',
    });

    try {
      await operation();

      setAction({
        pending: false,
        error: '',
      });
    } catch (error) {
      setAction({
        pending: false,
        error: getAuthErrorMessage(error),
      });
    }
  }

  async function login() {
    await runAuthAction(async () => {
      const auth = getFirebaseAuth();
      const provider = createGoogleProvider();

      await signInWithPopup(auth, provider);
    });
  }

  async function logout() {
    await runAuthAction(async () => {
      await signOut(getFirebaseAuth());
    });
  }

  return {
    user: session.user,
    loading: session.loading,
    pending: action.pending,
    error: session.error || action.error,
    login,
    logout,
  };
}