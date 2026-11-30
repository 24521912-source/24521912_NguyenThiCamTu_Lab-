
import { StrictMode } from 'react';
import {
    act,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';

import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import Pusher from 'pusher-js';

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

import App from './App';

vi.mock('pusher-js', () => ({
    default: vi.fn(),
}));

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

function createEmitter() {
    const handlers = new Map();

    return {
        handlers,

        bind: vi.fn((event, handler) => {
            if (!handlers.has(event)) {
                handlers.set(event, new Set());
            }

            handlers.get(event).add(handler);
        }),

        unbind: vi.fn((event, handler) => {
            handlers.get(event)?.delete(handler);
        }),

        unbind_all: vi.fn(() => {
            handlers.clear();
        }),

        emit(event, payload) {
            handlers.get(event)?.forEach((handler) => {
                handler(payload);
            });
        },
    };
}

describe('Application integration', () => {
    let clients;
    let authListeners;
    let apps;

    const auth = {};
    const provider = {};

    const user = {
        uid: 'user-1',
        displayName: 'Test User',
        email: 'student@example.com',
    };

    function activeClients() {
        return clients.filter((client) => client.active);
    }

    function currentClient() {
        return activeClients()[0];
    }

    function emitMessage(message) {
        act(() => {
            currentClient().channel.emit(
                'chat-message',
                message,
            );
        });
    }

    function emitAuthState(currentUser) {
        act(() => {
            authListeners.forEach((listener) => {
                listener(currentUser);
            });
        });
    }

    beforeEach(() => {
        vi.resetAllMocks();

        clients = [];
        apps = [];
        authListeners = new Set();

        vi.stubEnv('VITE_PUSHER_KEY', 'test-key');
        vi.stubEnv('VITE_PUSHER_CLUSTER', 'ap1');

        vi.stubEnv('VITE_FIREBASE_API_KEY', 'test-key');
        vi.stubEnv(
            'VITE_FIREBASE_AUTH_DOMAIN',
            'test.firebaseapp.com',
        );
        vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'test-project');
        vi.stubEnv('VITE_FIREBASE_STORAGE_BUCKET', 'test-bucket');
        vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '123');
        vi.stubEnv('VITE_FIREBASE_APP_ID', 'test-app');

        Pusher.mockImplementation(function () {
            const channel = createEmitter();

            const client = {
                active: true,
                channelName: null,
                channel,
                connection: createEmitter(),

                subscribe: vi.fn((channelName) => {
                    client.channelName = channelName;
                    return channel;
                }),

                unsubscribe: vi.fn(),

                disconnect: vi.fn(() => {
                    client.active = false;
                }),
            };

            clients.push(client);

            return client;
        });

        getApps.mockImplementation(() => apps);

        initializeApp.mockImplementation(() => {
            const app = { name: '[DEFAULT]' };
            apps.push(app);
            return app;
        });

        getAuth.mockReturnValue(auth);

        GoogleAuthProvider.mockImplementation(function () {
            return provider;
        });

        onAuthStateChanged.mockImplementation(
            (_auth, listener) => {
                authListeners.add(listener);

                return () => {
                    authListeners.delete(listener);
                };
            },
        );

        signInWithPopup.mockResolvedValue({ user });
        signOut.mockResolvedValue(undefined);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('receives 21 messages without reconnecting in Strict Mode', () => {
        const { unmount } = render(
            <StrictMode>
                <App />
            </StrictMode>,
        );

        expect(activeClients()).toHaveLength(1);
        expect(authListeners.size).toBe(1);
        expect(initializeApp).toHaveBeenCalledTimes(1);

        const initialConnectionCount = clients.length;
        const client = currentClient();

        act(() => {
            client.channel.emit(
                'pusher:subscription_succeeded',
            );
        });

        for (let i = 1; i <= 21; i += 1) {
            emitMessage({
                _id: String(i),
                roomId: 'general',
                sender: 'Test Publisher',
                text: `Test message ${i}`,
            });
        }

        expect(screen.getByText('21 messages'))
            .toBeInTheDocument();

        expect(screen.getByText('Test message 21'))
            .toBeInTheDocument();

        expect(clients).toHaveLength(initialConnectionCount);
        expect(activeClients()).toHaveLength(1);

        expect(
            client.channel.handlers.get('chat-message').size,
        ).toBe(1);

        unmount();

        expect(activeClients()).toHaveLength(0);
        expect(authListeners.size).toBe(0);
        expect(client.channel.handlers.size).toBe(0);
    });

    it('cleans up old subscriptions during repeated room switching', () => {
        const { unmount } = render(<App />);

        const firstClient = currentClient();

        const oldHandler = [
            ...firstClient.channel.handlers.get('chat-message'),
        ][0];

        emitMessage({
            _id: '1',
            roomId: 'general',
            sender: 'Alex',
            text: 'General message',
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Support' }),
        );

        expect(activeClients()).toHaveLength(1);
        expect(firstClient.active).toBe(false);

        expect(firstClient.unsubscribe)
            .toHaveBeenCalledWith('room-general');

        expect(firstClient.channel.handlers.size).toBe(0);
        expect(currentClient().channelName).toBe('room-support');

        act(() => {
            oldHandler({
                _id: 'late',
                roomId: 'support',
                sender: 'Alex',
                text: 'Late message',
            });
        });

        expect(screen.queryByText('Late message'))
            .not.toBeInTheDocument();

        emitMessage({
            _id: '2',
            roomId: 'support',
            sender: 'Sam',
            text: 'Support message',
        });

        expect(screen.getByText('Support message'))
            .toBeInTheDocument();

        for (let i = 0; i < 3; i += 1) {
            fireEvent.click(
                screen.getByRole('button', { name: 'General' }),
            );

            expect(activeClients()).toHaveLength(1);

            expect(screen.getByText('General message'))
                .toBeInTheDocument();

            fireEvent.click(
                screen.getByRole('button', { name: 'Support' }),
            );

            expect(activeClients()).toHaveLength(1);

            expect(screen.getByText('Support message'))
                .toBeInTheDocument();
        }

        unmount();

        expect(activeClients()).toHaveLength(0);

        for (const client of clients) {
            expect(client.channel.handlers.size).toBe(0);
            expect(client.disconnect).toHaveBeenCalledTimes(1);
        }
    });

    it('updates the interface after sign-in and sign-out', async () => {
        render(<App />);

        const initialConnectionCount = clients.length;

        emitAuthState(null);

        expect(screen.getByText('Signed out'))
            .toBeInTheDocument();

        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', {
                    name: 'Sign in with Google',
                }),
            );
        });

        expect(signInWithPopup)
            .toHaveBeenCalledWith(auth, provider);

        emitAuthState(user);

        expect(screen.getByText('Test User'))
            .toBeInTheDocument();

        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', {
                    name: 'Sign out',
                }),
            );
        });

        expect(signOut).toHaveBeenCalledWith(auth);

        emitAuthState(null);

        expect(screen.getByText('Signed out'))
            .toBeInTheDocument();

        expect(clients).toHaveLength(initialConnectionCount);
        expect(activeClients()).toHaveLength(1);
    });

    it('displays authentication errors without reconnecting', async () => {
        signInWithPopup.mockRejectedValueOnce({
            code: 'auth/popup-blocked',
        });

        render(<App />);

        emitAuthState(null);

        const initialConnectionCount = clients.length;

        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', {
                    name: 'Sign in with Google',
                }),
            );
        });

        expect(
            screen.getByText('Allow browser popups and try again.'),
        ).toBeInTheDocument();

        expect(clients).toHaveLength(initialConnectionCount);
        expect(activeClients()).toHaveLength(1);
    });
});
