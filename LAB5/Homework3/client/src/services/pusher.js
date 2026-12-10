import Pusher from 'pusher-js';

import {
  isValidRoomId,
} from '../constants/rooms.js';

export const MESSAGE_EVENT = 'message-created';

export function getRoomChannel(roomId) {
  if (!isValidRoomId(roomId)) {
    throw new Error('Invalid room ID.');
  }

  return `private-room-${roomId}`;
}

export function createChannelAuthorizer(
  user,
  fetcher = globalThis.fetch,
  baseUrl = import.meta.env.VITE_API_BASE_URL || '/api',
) {
  return (params, callback) => {
    async function authorize() {
      const token = await user.getIdToken();

      const response = await fetcher(
        `${baseUrl}/pusher/auth`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            socket_id: params.socketId,
            channel_name: params.channelName,
          }),
        },
      );

      if (!response.ok) {
        throw new Error(
          `Channel authorization failed (${response.status}).`,
        );
      }

      return response.json();
    }

    void authorize().then(
      (data) => callback(null, data),
      (error) => callback(error, null),
    );
  };
}

export function createPusherClient(user) {
  const key = import.meta.env.VITE_PUSHER_KEY;
  const cluster = import.meta.env.VITE_PUSHER_CLUSTER;

  if (!key || !cluster) {
    throw new Error(
      'Pusher client configuration is missing.',
    );
  }

  return new Pusher(key, {
    cluster,
    forceTLS: true,
    channelAuthorization: {
      customHandler: createChannelAuthorizer(user),
    },
  });
}

export function subscribeToRoom(
  client,
  roomId,
  handlers,
) {
  const channelName = getRoomChannel(roomId);
  const channel = client.subscribe(channelName);

  channel.bind(
    MESSAGE_EVENT,
    handlers.onMessage,
  );

  channel.bind(
    'pusher:subscription_succeeded',
    handlers.onSubscribed,
  );

  channel.bind(
    'pusher:subscription_error',
    handlers.onError,
  );

  return () => {
    channel.unbind(
      MESSAGE_EVENT,
      handlers.onMessage,
    );

    channel.unbind(
      'pusher:subscription_succeeded',
      handlers.onSubscribed,
    );

    channel.unbind(
      'pusher:subscription_error',
      handlers.onError,
    );

    client.unsubscribe(channelName);
  };
}