import type * as z from 'zod/v4';

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number, statusText: string) {
    super(`HTTP ${status} ${statusText}`.trim());
    this.name = 'HttpError';
    this.status = status;
  }
}

export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('Network request failed.', { cause });
    this.name = 'NetworkError';
  }
}

/**
 * Fetches JSON and only resolves for 2xx responses whose body matches `schema`.
 * HTTP errors, network failures and unexpected payloads all reject; none become "data".
 */
export async function fetchJson<T>(url: string, schema: z.ZodType<T>, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    // Caller-initiated aborts keep their AbortError so callers can ignore them.
    if (init.signal?.aborted) throw error;
    throw new NetworkError(error);
  }
  if (!response.ok) throw new HttpError(response.status, response.statusText);
  return schema.parse(await response.json());
}

/**
 * PLANTED INTERVIEW DEFECT (Challenge D fixture), kept only to reproduce the bug in tests.
 * fetch() resolves for 4xx/5xx, so without a response.ok check the error body is returned as data.
 */
export async function fetchJsonUnsafe(url: string): Promise<unknown> {
  const response = await fetch(url);
  return response.json();
}
