import {
  useEffect,
  useState,
} from 'react';

import {
  createPusherClient,
  subscribeToRoom,
} from '../services/pusher.js';

import {
  CHAT_ACTIONS as A,
} from '../reducers/chatReducer.js';

export function useRoomRealtime({
  user,
  roomId,
  dispatch,
  onSync,
}) {
  const [connection, setConnection] = useState({
    roomId: null,
    status: 'connecting',
  });

  useEffect(() => {
    let disposed = false;
    let client;
    let unsubscribe;

    function updateStatus(status) {
      if (!disposed) {
        setConnection({ roomId, status });
      }
    }

    function handleConnection({ current }) {
      updateStatus(
        current === 'connected'
          ? 'connecting'
          : current,
      );
    }

    function handleMessage(message) {
      if (
        disposed ||
        message?.roomId !== roomId
      ) {
        return;
      }

      if (message.historyRequired) {
        onSync();
        return;
      }

      dispatch({
        type: A.MESSAGE_RECEIVED,
        message,
      });
    }

    function handleSubscribed() {
      if (disposed) {
        return;
      }

      updateStatus('live');
      onSync();
    }

    function handleError() {
      updateStatus('error');
    }

    queueMicrotask(() => {
      if (disposed) {
        return;
      }

      try {
        updateStatus('connecting');

        client = createPusherClient(user);

        client.connection.bind(
          'state_change',
          handleConnection,
        );

        unsubscribe = subscribeToRoom(
          client,
          roomId,
          {
            onMessage: handleMessage,
            onSubscribed: handleSubscribed,
            onError: handleError,
          },
        );
      } catch {
        handleError();
      }
    });

    return () => {
      disposed = true;

      unsubscribe?.();

      client?.connection.unbind(
        'state_change',
        handleConnection,
      );

      client?.disconnect();
    };
  }, [user, roomId, dispatch, onSync]);

  return connection.roomId === roomId
    ? connection.status
    : 'connecting';
}