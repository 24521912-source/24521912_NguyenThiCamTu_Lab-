import { z } from 'zod';

import { getIdToken } from '../auth/auth.ts';

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
/** The API only puts messages here that are safe to show. */
const errorBodySchema = z.object({ error: z.string().min(1) });

/** A refusal by the API, as opposed to a network failure. */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Calls the API and validates the response, so callers only ever see contract-shaped data. */
export async function requestJson<T extends z.ZodType>(path: string, schema: T, init?: RequestInit): Promise<z.output<T>> {
  let response: Response;
  try {
    response = await fetch(baseUrl + path, init);
  } catch (error: unknown) {
    if (init?.signal?.aborted) throw error;
    throw new Error('Network error. Check your connection and try again.');
  }

  // A 204 has no body and parses as null.
  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) throw new ApiError(401, 'Your session has expired. Sign in again.');
    const reason = errorBodySchema.safeParse(body).data?.error ?? 'The server could not complete the request';
    throw new ApiError(response.status, `${reason} (HTTP ${response.status}).`);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error('The server returned unexpected data.');
  return parsed.data;
}

/** Sends a request with a current Firebase ID token. */
export async function requestAsUser<T extends z.ZodType>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  path: string,
  schema: T,
  { body, signal }: { body?: unknown; signal?: AbortSignal } = {},
): Promise<z.output<T>> {
  const headers: Record<string, string> = { Authorization: `Bearer ${await getIdToken()}` };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return requestJson(path, schema, { method, headers, signal, body: body === undefined ? undefined : JSON.stringify(body) });
}

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.');
