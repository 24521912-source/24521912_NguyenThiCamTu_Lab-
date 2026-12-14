import { afterEach, describe, expect, it, vi } from 'vitest';

import { fetchPosts, POSTS_ENDPOINT } from '../src/services/postsApi';
import { makePost } from './fixtures';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fetchPosts', () => {
  it('requests the posts endpoint and returns validated posts', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json([makePost('a'), { bad: true }]));
    vi.stubGlobal('fetch', fetchMock);

    const posts = await fetchPosts();

    expect(fetchMock).toHaveBeenCalledWith(POSTS_ENDPOINT, expect.objectContaining({ headers: { Accept: 'application/json' } }));
    expect(posts.map((post) => post._id)).toEqual(['a']);
  });

  it('throws on an HTTP error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('fail', { status: 503 })));

    await expect(fetchPosts()).rejects.toThrow('HTTP 503');
  });

  it('throws on a malformed body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ unexpected: true })));

    await expect(fetchPosts()).rejects.toThrow('invalid post data');
  });
});
