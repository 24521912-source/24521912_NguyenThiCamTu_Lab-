import { describe, expect, it, vi } from 'vitest';
import * as z from 'zod/v4';
import { fetchJson, fetchJsonUnsafe, HttpError, NetworkError } from '../../src/challenge-d/httpClient.ts';

const reelsSchema = z.array(z.object({ _id: z.string(), caption: z.string() }));
const REELS_URL = 'https://api.example.test/reels';

// Real Response objects carry status, ok and headers, unlike `{ json: async () => [] }` mocks.
function respondWith(body: unknown, status = 200, statusText = 'OK') {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(JSON.stringify(body), { status, statusText, headers: { 'content-type': 'application/json' } }));
}

describe('fetchJsonUnsafe (planted defect reproduction)', () => {
  it('returns a 500 error body as if it were data', async () => {
    respondWith({ error: 'Internal Server Error' }, 500, 'Internal Server Error');
    await expect(fetchJsonUnsafe(REELS_URL)).resolves.toEqual({ error: 'Internal Server Error' });
  });
});

describe('fetchJson', () => {
  it('returns validated data for a successful response', async () => {
    const fetchSpy = respondWith([{ _id: 'a', caption: 'First' }]);
    await expect(fetchJson(REELS_URL, reelsSchema)).resolves.toEqual([{ _id: 'a', caption: 'First' }]);
    expect(fetchSpy).toHaveBeenCalledWith(REELS_URL, {});
  });

  it.each([
    [400, 'Bad Request'],
    [401, 'Unauthorized'],
    [500, 'Internal Server Error'],
  ])('rejects HTTP %i with an HttpError', async (status, statusText) => {
    respondWith({ error: statusText }, status, statusText);
    const error = await fetchJson(REELS_URL, reelsSchema).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status, message: `HTTP ${status} ${statusText}` });
  });

  it('wraps network failures in a NetworkError that keeps the cause', async () => {
    const cause = new TypeError('fetch failed');
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(cause);
    const error = await fetchJson(REELS_URL, reelsSchema).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as NetworkError).cause).toBe(cause);
  });

  it('passes caller aborts through unchanged', async () => {
    const controller = new AbortController();
    controller.abort();
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(controller.signal.reason);
    await expect(fetchJson(REELS_URL, reelsSchema, { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('rejects a 200 response whose payload does not match the schema', async () => {
    respondWith({ error: 'not a list' });
    await expect(fetchJson(REELS_URL, reelsSchema)).rejects.toBeInstanceOf(z.ZodError);
  });
});
