import type { Post } from '../../shared/post.schema.ts';
import type { ChannelAuthResponse } from '../../shared/realtime.schema.ts';

/** What the API needs from a realtime provider. Tests supply a deterministic one. */
export interface RealtimeGateway {
  /** Announces a newly stored post. */
  publishInserted(post: Post): Promise<void>;
  /** Signs a subscription. The caller has already checked that the user owns the channel. */
  authorizeChannel(socketId: string, channel: string): ChannelAuthResponse;
}

/** Never rejects: the post is stored whether or not its event can be sent. */
export async function announceInserted(realtime: RealtimeGateway, post: Post): Promise<void> {
  try {
    await realtime.publishInserted(post);
  } catch (error: unknown) {
    // Only the message: provider errors can contain the signed request URL.
    console.error('Realtime publish failed:', error instanceof Error ? error.message : 'unknown error');
  }
}
