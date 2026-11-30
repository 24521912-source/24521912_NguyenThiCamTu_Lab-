
import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import Pusher from 'pusher-js';

export default function useRealtimeRoom(roomId, onMessage) {
    const latest = useRef(null);

    const [connection, setConnection] = useState({
        status: 'idle',
        error: null,
    });

    // Keep the latest committed callback without reconnecting.
    useLayoutEffect(() => {
        latest.current = { roomId, onMessage };

        return () => {
            latest.current = null;
        };
    }, [roomId, onMessage]);

    useEffect(() => {
        if (roomId == null) {
            setConnection({
                status: 'idle',
                error: null,
            });
            return;
        }

        if (
            typeof roomId !== 'string' ||
            !/^[a-zA-Z0-9_-]{1,159}$/.test(roomId)
        ) {
            setConnection({
                status: 'error',
                error: 'Invalid room identifier.',
            });
            return;
        }

        const key = import.meta.env.VITE_PUSHER_KEY;
        const cluster = import.meta.env.VITE_PUSHER_CLUSTER;

        if (!key?.trim() || !cluster?.trim()) {
            setConnection({
                status: 'error',
                error: 'Pusher configuration is missing.',
            });
            return;
        }

        const channelName = `room-${roomId}`;

        let active = true;
        let client;
        let channel;

        function isCurrentSubscription() {
            return (
                active &&
                latest.current?.roomId === roomId
            );
        }

        function updateConnection(status, error = null) {
            if (isCurrentSubscription()) {
                setConnection({ status, error });
            }
        }

        function handleMessage(message) {
            if (isCurrentSubscription()) {
                latest.current.onMessage?.(message);
            }
        }

        function handleSubscriptionSucceeded() {
            updateConnection('connected');
        }

        function handleSubscriptionError() {
            updateConnection(
                'error',
                'Unable to subscribe to the room.',
            );
        }

        function handleConnectionError() {
            updateConnection(
                'error',
                'Unable to connect to the realtime service.',
            );
        }

        function handleStateChange({ current }) {
            switch (current) {
                case 'connecting':
                case 'connected':
                    updateConnection('connecting');
                    break;

                case 'unavailable':
                case 'failed':
                    handleConnectionError();
                    break;

                case 'disconnected':
                    updateConnection('disconnected');
                    break;
            }
        }

        function cleanup() {
            if (!active) {
                return;
            }

            // Ignore callbacks that arrive after cleanup.
            active = false;

            channel?.unbind_all();

            if (client) {
                client.unsubscribe(channelName);

                client.connection.unbind(
                    'error',
                    handleConnectionError,
                );

                client.connection.unbind(
                    'state_change',
                    handleStateChange,
                );

                client.disconnect();
            }
        }

        updateConnection('connecting');

        try {
            client = new Pusher(key, {
                cluster,
                forceTLS: true,
            });

            client.connection.bind(
                'error',
                handleConnectionError,
            );

            client.connection.bind(
                'state_change',
                handleStateChange,
            );

            channel = client.subscribe(channelName);

            channel.bind('chat-message', handleMessage);

            channel.bind(
                'pusher:subscription_succeeded',
                handleSubscriptionSucceeded,
            );

            channel.bind(
                'pusher:subscription_error',
                handleSubscriptionError,
            );
        } catch {
            updateConnection(
                'error',
                'Unable to initialize the realtime service.',
            );

            cleanup();
        }

        return cleanup;
    }, [roomId]);

    return connection;
}
