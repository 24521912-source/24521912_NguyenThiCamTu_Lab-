
import {
    useEffect,
    useRef,
    useState,
} from 'react';

import {
    onAuthStateChanged,
    signInWithPopup,
    signOut as firebaseSignOut,
} from 'firebase/auth';

import { getFirebaseServices } from '../lib/firebase';

function getErrorMessage(error) {
    switch (error?.code) {
        case 'auth/popup-closed-by-user':
        case 'auth/cancelled-popup-request':
            return 'Google sign-in was cancelled.';

        case 'auth/popup-blocked':
            return 'Allow browser popups and try again.';

        case 'auth/unauthorized-domain':
            return 'This domain is not authorized in Firebase.';

        case 'auth/network-request-failed':
            return 'Network error. Please try again.';

        default:
            return 'Authentication failed. Please try again.';
    }
}

export default function useAuth() {
    const sessionRef = useRef(null);

    const [user, setUser] = useState(null);
    const [status, setStatus] = useState('loading');
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        let active = true;
        let unsubscribe;

        try {
            const services = getFirebaseServices();

            sessionRef.current = {
                ...services,
                pending: false,
            };

            unsubscribe = onAuthStateChanged(
                services.auth,
                (currentUser) => {
                    if (!active) {
                        return;
                    }

                    setUser(currentUser);

                    setStatus(
                        currentUser ? 'signed-in' : 'signed-out',
                    );
                },
                (authError) => {
                    if (active) {
                        setStatus('error');
                        setError(getErrorMessage(authError));
                    }
                },
            );
        } catch (initializationError) {
            sessionRef.current = null;

            setStatus('error');

            setError(
                initializationError.message ===
                    'Firebase configuration is missing.'
                    ? initializationError.message
                    : 'Unable to initialize Firebase authentication.',
            );
        }

        return () => {
            active = false;
            sessionRef.current = null;
            unsubscribe?.();
        };
    }, []);

    async function runAuthAction(action) {
        const session = sessionRef.current;

        if (!session || session.pending) {
            return;
        }

        session.pending = true;

        setBusy(true);
        setError(null);

        try {
            await action(session);
        } catch (authError) {
            if (sessionRef.current === session) {
                setError(getErrorMessage(authError));
            }
        } finally {
            session.pending = false;

            if (sessionRef.current === session) {
                setBusy(false);
            }
        }
    }

    async function signIn() {
        await runAuthAction(({ auth, provider }) =>
            signInWithPopup(auth, provider),
        );
    }

    async function signOut() {
        await runAuthAction(({ auth }) =>
            firebaseSignOut(auth),
        );
    }

    return {
        user,
        status,
        error,
        busy,
        signIn,
        signOut,
    };
}
