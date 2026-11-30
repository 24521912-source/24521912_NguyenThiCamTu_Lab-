
import { act, renderHook } from '@testing-library/react';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    initializeApp,
    getApps,
} from 'firebase/app';

import {
    getAuth,
    GoogleAuthProvider,
    onAuthStateChanged,
    signInWithPopup,
    signOut,
} from 'firebase/auth';

import useAuth from './useAuth';

vi.mock('firebase/app', () => ({
    initializeApp: vi.fn(),
    getApps: vi.fn(),
}));

vi.mock('firebase/auth', () => ({
    getAuth: vi.fn(),
    GoogleAuthProvider: vi.fn(),
    onAuthStateChanged: vi.fn(),
    signInWithPopup: vi.fn(),
    signOut: vi.fn(),
}));

describe('useAuth', () => {
    const app = { name: '[DEFAULT]' };
    const auth = {};
    const provider = {};
    const unsubscribe = vi.fn();

    const user = {
        uid: 'user-1',
        displayName: 'Test User',
        email: 'student@example.com',
    };

    let authListener;

    beforeEach(() => {
        vi.resetAllMocks();

        vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-key');
        vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'test.firebaseapp.com');
        vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project');
        vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', 'test-bucket');
        vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '123456');
        vi.stubEnv('VITE_FIREBASE_APP_ID', 'test-app');

        getApps.mockReturnValue([]);

        initializeApp.mockImplementation(() => {
            getApps.mockReturnValue([app]);
            return app;
        });

        getAuth.mockReturnValue(auth);

        GoogleAuthProvider.mockImplementation(function () {
            return provider;
        });

        onAuthStateChanged.mockImplementation(
            (_auth, listener) => {
                authListener = listener;
                return unsubscribe;
            },
        );

        signInWithPopup.mockResolvedValue({ user });
        signOut.mockResolvedValue(undefined);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('initializes Firebase using modular APIs', () => {
        renderHook(() => useAuth());

        expect(initializeApp).toHaveBeenCalledTimes(1);
        expect(getAuth).toHaveBeenCalledWith(app);
        expect(GoogleAuthProvider).toHaveBeenCalledTimes(1);
    });

    it('reuses an existing Firebase application', () => {
        getApps.mockReturnValue([app]);

        renderHook(() => useAuth());

        expect(initializeApp).not.toHaveBeenCalled();
        expect(getAuth).toHaveBeenCalledWith(app);
    });

    it('observes the signed-out state', () => {
        const { result } = renderHook(() => useAuth());

        act(() => {
            authListener(null);
        });

        expect(result.current.user).toBeNull();
        expect(result.current.status).toBe('signed-out');
    });

    it('observes the signed-in state', () => {
        const { result } = renderHook(() => useAuth());

        act(() => {
            authListener(user);
        });

        expect(result.current.user).toEqual(user);
        expect(result.current.status).toBe('signed-in');
    });

    it('signs in using a Google popup', async () => {
        const { result } = renderHook(() => useAuth());

        await act(async () => {
            await result.current.signIn();
        });

        expect(signInWithPopup)
            .toHaveBeenCalledWith(auth, provider);
    });

    it('signs out the current user', async () => {
        const { result } = renderHook(() => useAuth());

        act(() => {
            authListener(user);
        });

        await act(async () => {
            await result.current.signOut();
        });

        expect(signOut).toHaveBeenCalledWith(auth);

        act(() => {
            authListener(null);
        });

        expect(result.current.status).toBe('signed-out');
    });

    it('handles popup cancellation', async () => {
        signInWithPopup.mockRejectedValueOnce({
            code: 'auth/popup-closed-by-user',
        });

        const { result } = renderHook(() => useAuth());

        await act(async () => {
            await result.current.signIn();
        });

        expect(result.current.error)
            .toBe('Google sign-in was cancelled.');
        expect(result.current.busy).toBe(false);
    });

    it('handles blocked popups', async () => {
        signInWithPopup.mockRejectedValueOnce({
            code: 'auth/popup-blocked',
        });

        const { result } = renderHook(() => useAuth());

        await act(async () => {
            await result.current.signIn();
        });

        expect(result.current.error)
            .toBe('Allow browser popups and try again.');
    });

    it('handles missing Firebase configuration', () => {
        vi.stubEnv('VITE_FIREBASE_API_KEY', '');

        const { result } = renderHook(() => useAuth());

        expect(initializeApp).not.toHaveBeenCalled();
        expect(result.current.status).toBe('error');
        expect(result.current.error).toBeTruthy();
    });

    it('removes the auth listener on unmount', () => {
        const { unmount } = renderHook(() => useAuth());

        unmount();

        expect(unsubscribe).toHaveBeenCalledTimes(1);
    });
});
