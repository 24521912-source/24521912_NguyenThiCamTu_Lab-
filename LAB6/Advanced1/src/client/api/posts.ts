import { FirebaseError } from 'firebase/app';
import { z } from 'zod';

import { ApiErrorSchema } from '../../shared/mutation.schema.ts';
import { PostListSchema, PostSchema } from '../../shared/post.schema.ts';
import type { CreatePostRequest, Post } from '../../shared/post.schema.ts';
import type { Session } from '../auth/AuthProvider.tsx';

export const REQUEST_TIMEOUT_MS = 10_000;

/**
 * - `unreachable`: no usable answer; the server may still have processed the request
 * - `server`: the server answered, but only temporarily refused or failed
 * - `auth`: a fresh session is needed
 * - `rejected`: repeating the same request can never succeed
 */
export type ApiFailure = 'unreachable' | 'server' | 'auth' | 'rejected';

export class ApiRequestError extends Error {
  readonly kind: ApiFailure;

  constructor(kind: ApiFailure, message: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.kind = kind;
  }
}

export function toApiError(error: unknown): ApiRequestError {
  return error instanceof ApiRequestError
    ? error
    : new ApiRequestError('unreachable', 'The server could not be reached.');
}

function failureOf(status: number): ApiFailure {
  if (status === 401) return 'auth';
  return status >= 500 || status === 408 || status === 425 || status === 429 ? 'server' : 'rejected';
}

async function getToken(session: Session): Promise<string> {
  try {
    return await session.getToken();
  } catch (error: unknown) {
    // Offline with an expired token: Firebase cannot refresh it, but the session is still fine.
    if (error instanceof FirebaseError && error.code === 'auth/network-request-failed') throw toApiError(error);
    throw new ApiRequestError('auth', 'Your session has expired. Sign in again.');
  }
}

/** Calls the API as `session` and validates the answer. Every rejection is an ApiRequestError. */
export async function requestJson<T extends z.ZodType>(
  session: Session,
  path: string,
  schema: T,
  body?: unknown,
): Promise<z.output<T>> {
  const token = await getToken(session);

  let response: Response;
  let data: unknown;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    data = await response.json();
  } catch (error: unknown) {
    throw toApiError(error);
  }

  if (!response.ok) {
    const reason = ApiErrorSchema.safeParse(data).data?.error.message;
    throw new ApiRequestError(failureOf(response.status), reason ?? `The request failed (HTTP ${response.status}).`);
  }

  const parsed = schema.safeParse(data);
  // A success status with an unreadable body proves nothing about the stored record.
  if (!parsed.success) throw new ApiRequestError('server', 'The server returned unexpected data.');
  return parsed.data;
}

export function fetchPosts(session: Session): Promise<Post[]> {
  return requestJson(session, '/api/posts', PostListSchema);
}

/** Safe to repeat with the same request: the server stores at most one post for it. */
export function sendPost(session: Session, request: CreatePostRequest): Promise<Post> {
  return requestJson(session, '/api/posts', PostSchema, request);
}
