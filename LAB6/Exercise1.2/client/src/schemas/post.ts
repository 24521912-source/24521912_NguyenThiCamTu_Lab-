import { z } from 'zod';

import { secureUrl } from './media';

export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: secureUrl,
  createdAt: z.iso.datetime(),
});

export type Post = z.infer<typeof PostSchema>;
