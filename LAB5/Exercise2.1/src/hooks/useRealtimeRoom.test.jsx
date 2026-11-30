
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';
import Pusher from 'pusher-js';
import useRealtimeRoom from './useRealtimeRoom';

vi.mock('pusher-js', () => ({
    default: vi.fn(),
}));

function createEmitter() {
    const handlers = new Map();

    return {
        handlers,
        bind: vi.fn((event, handler) => {
            handlers.set(event, handler);
        }),
        unbind: vi.fn((event, handler) => {
            if (handlers.get(event) === handler) {
                handlers.delete(event);
            }
        }),
        unbind_all: vi.fn(() => {
            handlers.clear();
        }),
        emit(event, payload) {
            handlers.get(event)?.(payload);
        },
    };
}

function createClient() {
    const channel = createEmitter();

    return {
        channel,
        connection: createEmitter(),
        subscribe: vi.fn(() => channel),
        unsubscribe: vi.fn(),
        disconnect: vi.fn(),
    };
}

describe('useRealtimeRoom', () => {
    let clients;

    beforeEach(() => {
        clients = [];

        vi.stubEnv('VITE_PUSHER_KEY', 'test-key');
        vi.stubEnv('VITE_PUSHER_CLUSTER', 'ap1');

        Pusher.mockReset();

        Pusher.mockImplementation(function () {
            const client = createClient();
            clients.push(client);
            return client;
        });
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('subscribes to the correct room and event', () => {
        const onMessage = vi.fn();

        renderHook(() => useRealtimeRoom('general', onMessage));

        expect(Pusher).toHaveBeenCalledWith('test-key', {
            cluster: 'ap1',
            forceTLS: true,
        });

        expect(clients[0].subscribe)
            .toHaveBeenCalledWith('room-general');

        expect(clients[0].channel.bind)
            .toHaveBeenCalledWith(
                'chat-message',
                expect.any(Function),
            );
    });

    it('delivers incoming messages', () => {
        const onMessage = vi.fn();
        const message = { _id: '1', text: 'Hello' };

        renderHook(() => useRealtimeRoom('general', onMessage));

        act(() => {
            clients[0].channel.emit('chat-message', message);
        });

        expect(onMessage).toHaveBeenCalledExactlyOnceWith(message);
    });

    it('receives 21 messages without reconnecting', () => {
        const { result } = renderHook(() => {
            const [messages, setMessages] = useState([]);

            useRealtimeRoom('general', (message) => {
                setMessages((previous) => [...previous, message]);
            });

            return messages;
        });

        for (let i = 1; i <= 21; i += 1) {
            act(() => {
                clients[0].channel.emit('chat-message', {
                    _id: String(i),
                    text: `Message ${i}`,
                });
            });
        }

        expect(result.current).toHaveLength(21);
        expect(Pusher).toHaveBeenCalledTimes(1);
        expect(clients[0].subscribe).toHaveBeenCalledTimes(1);
        expect(clients[0].disconnect).not.toHaveBeenCalled();
    });

    it('uses the latest callback without reconnecting', () => {
        const firstCallback = vi.fn();
        const secondCallback = vi.fn();

        const { rerender } = renderHook(
            ({ callback }) => useRealtimeRoom('general', callback),
            {
                initialProps: { callback: firstCallback },
            },
        );

        rerender({ callback: secondCallback });

        act(() => {
            clients[0].channel.emit('chat-message', {
                _id: '1',
            });
        });

        expect(firstCallback).not.toHaveBeenCalled();
        expect(secondCallback).toHaveBeenCalledTimes(1);
        expect(Pusher).toHaveBeenCalledTimes(1);
    });

    it('cleans up the old connection when switching rooms', () => {
        const onMessage = vi.fn();

        const { rerender } = renderHook(
            ({ roomId }) => useRealtimeRoom(roomId, onMessage),
            {
                initialProps: { roomId: 'general' },
            },
        );

        const oldClient = clients[0];

        rerender({ roomId: 'support' });

        expect(oldClient.channel.unbind_all)
            .toHaveBeenCalledTimes(1);

        expect(oldClient.unsubscribe)
            .toHaveBeenCalledWith('room-general');

        expect(oldClient.disconnect)
            .toHaveBeenCalledTimes(1);

        expect(oldClient.channel.handlers.size).toBe(0);
        expect(oldClient.connection.handlers.size).toBe(0);

        expect(Pusher).toHaveBeenCalledTimes(2);

        expect(clients[1].subscribe)
            .toHaveBeenCalledWith('room-support');
    });

    it('ignores late messages from the previous room', () => {
        const onMessage = vi.fn();

        const { rerender } = renderHook(
            ({ roomId }) => useRealtimeRoom(roomId, onMessage),
            {
                initialProps: { roomId: 'general' },
            },
        );

        const oldHandler =
            clients[0].channel.handlers.get('chat-message');

        rerender({ roomId: 'support' });

        act(() => {
            oldHandler({ _id: 'old' });

            clients[1].channel.emit('chat-message', {
                _id: 'new',
            });
        });

        expect(onMessage)
            .toHaveBeenCalledExactlyOnceWith({ _id: 'new' });
    });

    it('cleans up the connection when unmounted', () => {
        const { unmount } = renderHook(() =>
            useRealtimeRoom('general', vi.fn()),
        );

        const client = clients[0];

        unmount();

        expect(client.channel.unbind_all)
            .toHaveBeenCalledTimes(1);

        expect(client.unsubscribe)
            .toHaveBeenCalledWith('room-general');

        expect(client.disconnect)
            .toHaveBeenCalledTimes(1);

        expect(client.connection.handlers.size).toBe(0);
    });

    it('handles missing Pusher configuration', () => {
        vi.stubEnv('VITE_PUSHER_KEY', '');

        const { result } = renderHook(() =>
            useRealtimeRoom('general', vi.fn()),
        );

        expect(Pusher).not.toHaveBeenCalled();
        expect(result.current.status).toBe('error');
        expect(result.current.error).toBeTruthy();
    });

    it('rejects invalid room identifiers', () => {
        const { result } = renderHook(() =>
            useRealtimeRoom('invalid room', vi.fn()),
        );

        expect(Pusher).not.toHaveBeenCalled();
        expect(result.current.status).toBe('error');
    });

    it('reports successful room subscriptions', () => {
        const { result } = renderHook(() =>
            useRealtimeRoom('general', vi.fn()),
        );

        expect(result.current.status).toBe('connecting');

        act(() => {
            clients[0].channel.emit(
                'pusher:subscription_succeeded',
            );
        });

        expect(result.current.status).toBe('connected');
        expect(result.current.error).toBeNull();
    });

    it('reports connection errors', () => {
        const { result } = renderHook(() =>
            useRealtimeRoom('general', vi.fn()),
        );

        act(() => {
            clients[0].connection.emit('error', {
                message: 'Connection failed',
            });
        });

        expect(result.current.status).toBe('error');
        expect(result.current.error).toBeTruthy();
    });

    it('handles client initialization failures', () => {
        Pusher.mockImplementationOnce(function () {
            throw new Error('Initialization failed');
        });

        const { result } = renderHook(() =>
            useRealtimeRoom('general', vi.fn()),
        );

        expect(result.current.status).toBe('error');
        expect(result.current.error).toBeTruthy();
    });
});
