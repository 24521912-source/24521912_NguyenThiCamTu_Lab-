import { z } from 'zod';

import { MutationStateSchema } from '../../shared/mutation.schema.ts';
import { ClientRequestIdSchema, PostPayloadSchema } from '../../shared/post.schema.ts';

/**
 * One unconfirmed submission, in the UI and in IndexedDB. Strict: a token or any other
 * extra field makes the record invalid. Confirmed submissions are posts, not operations.
 */
export const OperationSchema = z.strictObject({
  clientRequestId: ClientRequestIdSchema,
  ownerUid: z.string().min(1),
  payload: PostPayloadSchema,
  createdAt: z.iso.datetime(),
  state: MutationStateSchema.exclude(['confirmed']),
  attempts: z.int().nonnegative(),
  lastError: z.string().nullable(),
});
export type Operation = z.infer<typeof OperationSchema>;
