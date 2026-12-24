import { POST_INSERTED_EVENT, POSTS_CHANNEL } from '@lab6-hw1/contracts';
import type { Post } from '@lab6-hw1/contracts';
import type Pusher from 'pusher';

/** Announces a saved post. Never rejects: the post is stored whether or not the event is sent. */
export type PublishPost = (post: Post) => Promise<void>;

export function createPostPublisher(pusher: Pick<Pusher, 'trigger'>): PublishPost {
  return async (post) => {
    try {
      await pusher.trigger(POSTS_CHANNEL, POST_INSERTED_EVENT, post);
    } catch (error: unknown) {
      // Only the message: Pusher errors also contain the signed request URL.
      console.error('Realtime publish failed:', error instanceof Error ? error.message : 'unknown error');
    }
  };
}
