import { afterEach, describe, expect, it, vi } from 'vitest';

import { createPost, POSTS_ENDPOINT } from '../src/services/postsApi';
import { makePost } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

function payload() {
  const data = new FormData();
  data.set('caption', 'Hello');
  data.set('media', new File(['img'], 'photo.png', { type: 'image/png' }));
  return data;
}

describe('createPost', () => {
  it('posts the native FormData without a manual Content-Type header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(makePost('created'), { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);
    const data = payload();

    const post = await createPost(data);

    expect(post._id).toBe('created');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(POSTS_ENDPOINT);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(data);
    expect(init.body).toBeInstanceOf(FormData);
    const headers = new Headers(init.headers);
    expect(headers.has('Content-Type')).toBe(false);
    expect((init.body as FormData).get('caption')).toBe('Hello');
    expect((init.body as FormData).get('media')).toBeInstanceOf(File);
  });

  it('surfaces the server error message on an HTTP error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ message: 'Caption is required.' }, { status: 400 })));

    await expect(createPost(payload())).rejects.toThrow('Caption is required.');
  });

  it('falls back to the status code for a non-JSON error body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>', { status: 502 })));

    await expect(createPost(payload())).rejects.toThrow('Upload failed (HTTP 502).');
  });

  it('reports a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    await expect(createPost(payload())).rejects.toThrow('Network error');
  });

  it('rejects an invalid success response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: true }, { status: 201 })));

    await expect(createPost(payload())).rejects.toThrow('invalid post');
  });
});
