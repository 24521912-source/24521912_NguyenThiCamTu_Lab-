import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const getIdToken = vi.hoisted(() => vi.fn<() => Promise<string>>());
vi.mock('../src/auth/auth', () => ({ getIdToken }));

const { PostError, createPost } = await import('../src/services/posts');

const POST = {
  _id: '665f1c2e8b3a4d0012345678',
  authorUid: 'alice-uid',
  username: 'Alice',
  caption: 'Evidence',
  mediaUrl: 'https://cdn.example.com/media/alice-uid/1.png',
  createdAt: '2026-12-14T10:00:00.000Z',
};

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  getIdToken.mockResolvedValue('id-token');
  fetchMock.mockResolvedValue(Response.json(POST, { status: 201 }));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('createPost', () => {
  it('sends only caption and mediaUrl as JSON with the ID token', async () => {
    await expect(createPost('Evidence', POST.mediaUrl)).resolves.toEqual(POST);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/v2/posts');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer id-token');
    expect(JSON.parse(String(init?.body))).toEqual({ caption: 'Evidence', mediaUrl: POST.mediaUrl });
  });

  it('reports server rejections', async () => {
    fetchMock.mockResolvedValue(Response.json({ error: 'not found in storage' }, { status: 400 }));

    await expect(createPost('x', POST.mediaUrl)).rejects.toBeInstanceOf(PostError);
  });

  it('rejects a malformed post response', async () => {
    fetchMock.mockResolvedValue(Response.json({ ...POST, _id: undefined }, { status: 201 }));

    await expect(createPost('x', POST.mediaUrl)).rejects.toThrow('invalid post');
  });
});
