import { HttpError } from '../errors.ts';

/** The request ID already belongs to a post with different content. */
export class RequestConflictError extends HttpError {
  constructor() {
    super(409, 'request_conflict', 'This request ID was already used for a different post.');
  }
}

/** E11000 on the request index. A violation of any other unique index is a real error. */
export function isDuplicateRequest(error: unknown): boolean {
  const { code, keyPattern } = (error ?? {}) as { code?: unknown; keyPattern?: Record<string, unknown> };
  return code === 11000 && keyPattern?.clientRequestId !== undefined;
}
