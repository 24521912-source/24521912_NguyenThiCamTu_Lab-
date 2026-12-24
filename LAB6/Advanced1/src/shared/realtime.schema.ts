import { z } from 'zod';

import { PostSchema } from './post.schema.ts';

/** Both events carry the full canonical record, so the client treats them alike. */
export const POST_INSERTED_EVENT = 'post.inserted';
export const POST_CHANGED_EVENT = 'post.changed';
export const PostEventSchema = PostSchema;

/** Private channel of one user. The API authorizes only its owner. */
export function userChannel(uid: string): string {
  return `private-user-${uid}`;
}

/** POST /api/realtime/auth, using the field names of the Pusher protocol. */
export const ChannelAuthRequestSchema = z.strictObject({
  socket_id: z.string().regex(/^\d+\.\d+$/),
  channel_name: z.string().min(1).max(200),
});
export const ChannelAuthResponseSchema = z.object({ auth: z.string().min(1) });
export type ChannelAuthResponse = z.infer<typeof ChannelAuthResponseSchema>;
