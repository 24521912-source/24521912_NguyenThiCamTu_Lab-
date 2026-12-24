import type { z } from 'zod';

const baseUrl = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');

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

  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? 'Your session has expired. Sign in again.'
        : `The server could not complete the request (HTTP ${response.status}).`,
    );
  }

  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!parsed.success) throw new Error('The server returned unexpected data.');
  return parsed.data;
}
