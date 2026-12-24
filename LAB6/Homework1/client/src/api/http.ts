import { z } from 'zod';

import { getIdToken } from '../auth/auth';

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
/** The API only puts messages here that are safe to show. */
const ErrorBodySchema = z.object({ error: z.string().min(1) });

/** Calls the API and validates the response, so callers only ever see contract-shaped data. */
export async function requestJson<T extends z.ZodType>(
  path: string,
  schema: T,
  init?: RequestInit,
): Promise<z.output<T>> {
  let response: Response;
  try {
    response = await fetch(baseUrl + path, init);
  } catch (error: unknown) {
    if (init?.signal?.aborted) throw error;
    throw new Error('Network error. Check your connection and try again.');
  }

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) throw new Error('Your session has expired. Sign in again.');
    const reason = ErrorBodySchema.safeParse(body).data?.error ?? 'The server could not complete the request';
    throw new Error(`${reason} (HTTP ${response.status}).`);
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error('The server returned unexpected data.');
  return parsed.data;
}

/** Sends an authenticated mutation with a current Firebase ID token. */
export async function postJson<T extends z.ZodType>(path: string, schema: T, body: unknown): Promise<z.output<T>> {
  const idToken = await getIdToken();
  return requestJson(path, schema, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
    body: JSON.stringify(body),
  });
}
