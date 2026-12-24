import { DELTA_EVENT, deltaSchema, PULSE_CHANNEL } from '@s3t/contracts';
import type { Delta } from '@s3t/contracts';
import Pusher from 'pusher-js';

export type Connection = 'off' | 'connecting' | 'live' | 'reconnecting';

interface DeltaListener {
  onDelta: (delta: Delta) => void;
  onConnection: (connection: Connection) => void;
  /** Fires after the first subscription and after every reconnect. */
  onSubscribed: () => void;
}

/** Opens one connection owned by the caller and returns the function that releases it. */
export function subscribeToDeltas({ onDelta, onConnection, onSubscribed }: DeltaListener): () => void {
  // Public app key and cluster; the Pusher secret exists only on the server.
  const key = import.meta.env.VITE_PUSHER_KEY?.trim();
  const cluster = import.meta.env.VITE_PUSHER_CLUSTER?.trim();
  if (!key || !cluster) return () => {};

  let release = () => {};

  // StrictMode mounts, unmounts and mounts again at once. Waiting one tick avoids opening a
  // socket only to close it while connecting, which browsers report as a console warning.
  const timer = setTimeout(() => {
    onConnection('connecting');
    const pusher = new Pusher(key, { cluster });
    const channel = pusher.subscribe(PULSE_CHANNEL);
    let wasLive = false;

    channel.bind(DELTA_EVENT, (payload: unknown) => {
      const delta = deltaSchema.safeParse(payload);
      if (delta.success) onDelta(delta.data);
    });
    channel.bind('pusher:subscription_succeeded', () => {
      wasLive = true;
      onConnection('live');
      onSubscribed();
    });
    pusher.connection.bind('state_change', ({ current }: { current: string }) => {
      if (current !== 'connected') onConnection(wasLive ? 'reconnecting' : 'connecting');
    });

    release = () => {
      pusher.connection.unbind_all();
      channel.unbind_all();
      pusher.unsubscribe(PULSE_CHANNEL);
      pusher.disconnect();
    };
  }, 0);

  return () => {
    clearTimeout(timer);
    release();
  };
}
