import type { IncomingMessage, ServerResponse } from 'node:http';

import type { Connect, Plugin } from 'vite';

/**
 * LOCAL MOCK API — development and test fixture only, not a real backend.
 * Data lives in memory and resets when the dev server restarts.
 */

interface StoredPost {
  _id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaPath: string;
  createdAt: string;
}

interface StoredMedia {
  contentType: string;
  body: Buffer;
}

function seedSvg(label: string, color: string): Buffer {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">` +
      `<rect width="600" height="400" fill="${color}"/>` +
      `<text x="300" y="210" font-family="sans-serif" font-size="40" fill="#fff" text-anchor="middle">${label}</text>` +
      `</svg>`,
  );
}

export function createMockStore() {
  const media = new Map<string, StoredMedia>([
    ['seed-1', { contentType: 'image/svg+xml', body: seedSvg('Mock image 1', '#0969da') }],
    ['seed-2', { contentType: 'image/svg+xml', body: seedSvg('Mock image 2', '#1a7f37') }],
  ]);

  // Newest first.
  const posts: StoredPost[] = [
    {
      _id: 'mock-post-2',
      authorUid: 'mock-user-2',
      username: 'mock_bao',
      caption: 'Second seeded post from the local mock API.',
      mediaPath: '/api/media/seed-2',
      createdAt: '2026-01-02T09:00:00.000Z',
    },
    {
      _id: 'mock-post-1',
      authorUid: 'mock-user-1',
      username: 'mock_an',
      caption: 'First seeded post from the local mock API.',
      mediaPath: '/api/media/seed-1',
      createdAt: '2026-01-01T09:00:00.000Z',
    },
  ];

  return { media, posts };
}

type MockStore = ReturnType<typeof createMockStore>;

function toPublicPost(post: StoredPost, origin: string) {
  const { mediaPath, ...rest } = post;
  return { ...rest, mediaUrl: `${origin}${mediaPath}` };
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export function createMockPostsHandler(store: MockStore = createMockStore()): Connect.NextHandleFunction {
  return (req: IncomingMessage, res: ServerResponse, next: Connect.NextFunction) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const origin = `http://${req.headers.host ?? 'localhost'}`;

    if (url.pathname === '/api/posts' && req.method === 'GET') {
      sendJson(res, 200, store.posts.map((post) => toPublicPost(post, origin)));
      return;
    }

    const mediaMatch = /^\/api\/media\/([\w-]+)$/.exec(url.pathname);
    if (mediaMatch?.[1] && req.method === 'GET') {
      const item = store.media.get(mediaMatch[1]);
      if (!item) {
        sendJson(res, 404, { message: 'Media not found.' });
        return;
      }
      res.statusCode = 200;
      res.setHeader('Content-Type', item.contentType);
      res.end(item.body);
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      sendJson(res, 404, { message: 'Not found.' });
      return;
    }

    next();
  };
}

export function mockPostsApi(): Plugin {
  return {
    name: 'mock-posts-api',
    configureServer(server) {
      server.middlewares.use(createMockPostsHandler());
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMockPostsHandler());
    },
  };
}
