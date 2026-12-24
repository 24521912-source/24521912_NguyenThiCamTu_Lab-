import Pusher from 'pusher';

import { FEED_CHANNEL, FEED_EVENT } from './eventSchema.ts';
import type { FeedEvent } from './eventSchema.ts';

/** What the application needs from a realtime provider. The tests supply a local one. */
export interface FeedPublisher {
  publish(event: FeedEvent): Promise<void>;
  /** Signs a subscription to the feed channel. The caller has already checked the permission. */
  authorize(socketId: string): { auth: string };
}

export interface PusherCredentials {
  appId: string;
  key: string;
  secret: string;
  cluster: string;
}

export function createPusherPublisher(credentials: PusherCredentials): FeedPublisher {
  const pusher = new Pusher({ ...credentials, useTLS: true, timeout: 5_000 });

  return {
    async publish(event) {
      await pusher.trigger(FEED_CHANNEL, FEED_EVENT, event);
    },
    authorize: (socketId) => pusher.authorizeChannel(socketId, FEED_CHANNEL),
  };
}
