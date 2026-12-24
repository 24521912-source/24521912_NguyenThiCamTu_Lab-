import { z } from 'zod';

/**
 * Lifecycle of one logical submission:
 * - `pending`: recorded, waiting for or in the middle of a request
 * - `confirmed`: the canonical record is known
 * - `retryable`: the outcome is unknown or temporary; replay with the same request ID
 * - `failed`: the server refused it permanently; never replayed
 */
export const MutationStateSchema = z.enum(['pending', 'confirmed', 'retryable', 'failed']);
export type MutationState = z.infer<typeof MutationStateSchema>;

export const ApiErrorCodeSchema = z.enum([
  'missing_token',
  'invalid_token',
  'expired_token',
  'invalid_request',
  'request_conflict',
  'forbidden_channel',
  'realtime_unavailable',
  'not_found',
  'internal_error',
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>;

/** Body of every non-2xx API response. The message is safe to show. */
export const ApiErrorSchema = z.object({
  error: z.object({ code: ApiErrorCodeSchema, message: z.string().min(1) }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
