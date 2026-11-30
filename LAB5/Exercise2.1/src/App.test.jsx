
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import useRealtimeRoom from './hooks/useRealtimeRoom';
import useAuth from './hooks/useAuth';
import App from './App';

vi.mock('./hooks/useRealtimeRoom', () => ({
    default: vi.fn(),
}));

vi.mock('./hooks/useAuth', () => ({
    default: vi.fn(),
}));

const signIn = vi.fn();
const signOut = vi.fn();

function emitMessage(message) {
    const callback = useRealtimeRoom.mock.calls.at(-1)[1];

    act(() => {
        callback(message);
    });
}

describe('Messaging workspace', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        useRealtimeRoom.mockReturnValue({
            status: 'connected',
            error: null,
        });

        useAuth.mockReturnValue({
            user: null,
            status: 'signed-out',
            error: null,
            busy: false,
            signIn,
            signOut,
        });
    });

    it('renders the messaging workspace heading', () => {
        render(<App />);

        expect(
            screen.getByRole('heading', {
                name: 'Realtime Messaging',
            }),
        ).toBeInTheDocument();
    });

    it('displays incoming messages', () => {
        render(<App />);

        emitMessage({
            _id: '1',
            roomId: 'general',
            sender: 'Alex',
            text: 'Hello everyone',
        });

        expect(screen.getByText('Hello everyone'))
            .toBeInTheDocument();
    });

    it('keeps messages separated by room', () => {
        render(<App />);

        emitMessage({
            _id: '1',
            roomId: 'general',
            sender: 'Alex',
            text: 'General message',
        });

        fireEvent.click(
            screen.getByRole('button', { name: 'Support' }),
        );

        expect(useRealtimeRoom)
            .toHaveBeenLastCalledWith(
                'support',
                expect.any(Function),
            );

        expect(screen.queryByText('General message'))
            .not.toBeInTheDocument();

        emitMessage({
            _id: '2',
            roomId: 'support',
            sender: 'Sam',
            text: 'Support message',
        });

        expect(screen.getByText('Support message'))
            .toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', { name: 'General' }),
        );

        expect(screen.getByText('General message'))
            .toBeInTheDocument();

        expect(screen.queryByText('Support message'))
            .not.toBeInTheDocument();
    });

    it('rejects duplicate and invalid messages', () => {
        render(<App />);

        const message = {
            _id: '1',
            roomId: 'general',
            sender: 'Alex',
            text: 'Unique message',
        };

        emitMessage(message);
        emitMessage(message);

        emitMessage({
            ...message,
            _id: '2',
            roomId: 'support',
            text: 'Wrong room',
        });

        emitMessage({
            ...message,
            _id: '',
            text: 'Invalid message',
        });

        expect(screen.getAllByText('Unique message'))
            .toHaveLength(1);

        expect(screen.queryByText('Wrong room'))
            .not.toBeInTheDocument();

        expect(screen.queryByText('Invalid message'))
            .not.toBeInTheDocument();
    });

    it('supports Google sign-in', () => {
        render(<App />);

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Sign in with Google',
            }),
        );

        expect(signIn).toHaveBeenCalledTimes(1);
    });

    it('displays the signed-in user and supports sign-out', () => {
        useAuth.mockReturnValue({
            user: {
                uid: 'user-1',
                displayName: 'Test User',
            },
            status: 'signed-in',
            error: null,
            busy: false,
            signIn,
            signOut,
        });

        render(<App />);

        expect(screen.getByText('Test User'))
            .toBeInTheDocument();

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Sign out',
            }),
        );

        expect(signOut).toHaveBeenCalledTimes(1);
    });

    it('displays connection and authentication errors', () => {
        useRealtimeRoom.mockReturnValue({
            status: 'error',
            error: 'Pusher configuration is missing.',
        });

        useAuth.mockReturnValue({
            user: null,
            status: 'error',
            error: 'Firebase configuration is missing.',
            busy: false,
            signIn,
            signOut,
        });

        render(<App />);

        expect(
            screen.getByText('Pusher configuration is missing.'),
        ).toBeInTheDocument();

        expect(
            screen.getByText('Firebase configuration is missing.'),
        ).toBeInTheDocument();
    });
});
