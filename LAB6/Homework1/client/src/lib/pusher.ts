import { POST_INSERTED_EVENT, PostInsertedEventSchema, POSTS_CHANNEL } from '@lab6-hw1/contracts';
import type { Post } from '@lab6-hw1/contracts';
import Pusher from 'pusher-js';

interface PostListener {
  onPost: (post: Post) => void;
  /** Fires after the first subscription and after every reconnect. */
  onSubscribed: () => void;
}

/** Public app key and cluster; the Pusher secret exists only on the server. */
function readConfig() {
  const key = import.meta.env.VITE_PUSHER_KEY?.trim();
  const cluster = import.meta.env.VITE_PUSHER_CLUSTER?.trim();
  return key && cluster ? { key, cluster } : null;
}

export const isRealtimeConfigured = () => readConfig() !== null;

/** Opens one connection owned by the caller and returns the function that releases it. */
export function subscribeToPosts({ onPost, onSubscribed }: PostListener): () => void {
  const config = readConfig();
  if (!config) return () => {};

  let release = () => {};

  // StrictMode mounts, unmounts and mounts again at once. Waiting one tick avoids opening a
  // socket only to close it while connecting, which browsers report as a console warning.
  const timer = setTimeout(() => {
    const pusher = new Pusher(config.key, { cluster: config.cluster });
    const channel = pusher.subscribe(POSTS_CHANNEL);

    channel.bind(POST_INSERTED_EVENT, (payload: unknown) => {
      const event = PostInsertedEventSchema.safeParse(payload);
      if (event.success) onPost(event.data);
    });
    channel.bind('pusher:subscription_succeeded', onSubscribed);

    release = () => {
      channel.unbind_all();
      pusher.unsubscribe(POSTS_CHANNEL);
      pusher.disconnect();
    };
  }, 0);

  return () => {
    clearTimeout(timer);
    release();
  };
}
