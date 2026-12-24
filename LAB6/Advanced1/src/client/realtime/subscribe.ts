import type Pusher from 'pusher-js';

import type { Post } from '../../shared/post.schema.ts';
import {
  POST_CHANGED_EVENT,
  POST_INSERTED_EVENT,
  PostEventSchema,
  userChannel,
} from '../../shared/realtime.schema.ts';

export interface PostSubscriber {
  onPost: (post: Post) => void;
  /** Runs after the first subscription and again after every reconnect. */
  onSubscribed: () => void;
  onInterrupted: () => void;
  /** The API refused the channel. Pusher does not try again by itself. */
  onRefused: () => void;
}

/** Subscribes to the user's private channel and returns the function that releases everything. */
export function subscribeToPosts(pusher: Pusher, uid: string, subscriber: PostSubscriber): () => void {
  const channel = pusher.subscribe(userChannel(uid));

  const handlePost = (payload: unknown) => {
    const event = PostEventSchema.safeParse(payload);
    if (event.success && event.data.ownerUid === uid) subscriber.onPost(event.data);
  };
  const handleState = ({ current }: { current: string }) => {
    if (current !== 'connected') subscriber.onInterrupted();
  };

  channel.bind(POST_INSERTED_EVENT, handlePost);
  channel.bind(POST_CHANGED_EVENT, handlePost);
  channel.bind('pusher:subscription_succeeded', subscriber.onSubscribed);
  channel.bind('pusher:subscription_error', subscriber.onRefused);
  pusher.connection.bind('state_change', handleState);

  return () => {
    pusher.connection.unbind('state_change', handleState);
    channel.unbind_all();
    pusher.unsubscribe(channel.name);
    pusher.disconnect();
  };
}
