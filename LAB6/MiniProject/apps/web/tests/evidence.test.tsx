import type { Dossier, Reel, SignMediaResponse } from '@s3t/contracts';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COMMITTED_AT, petition, post, postDelta, removal } from './fixtures.ts';
import { live } from './mocks.ts';
import { json, renderApp } from './render.tsx';

vi.mock('firebase/auth', () => import('./mocks.ts').then((m) => m.firebaseAuthMock));
vi.mock('../src/lib/pusher.ts', () => import('./mocks.ts').then((m) => m.pusherMock));

const dossier: Dossier = {
  id: 'handrail',
  title: 'Loose handrail',
  summary: 'A summary.',
  stories: [
    { id: 's1', happenedAt: 'Day 1', title: 'Reported', text: 'It moved.' },
    { id: 's2', happenedAt: 'Day 3', title: 'Repaired', text: 'It holds.' },
  ],
  isDemo: true,
};
const signed: SignMediaResponse = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  fields: { api_key: 'k', timestamp: '1', signature: 's', public_id: 's3t-pulse/image/a/1', allowed_formats: 'png', overwrite: 'false' },
  expiresAt: COMMITTED_AT,
};

/** Stands in for the browser's upload to the storage provider. */
const uploads: { url: string; form: FormData; finish: (status: number) => void; progress: (loaded: number, total: number) => void }[] = [];
class FakeXhr {
  upload: { onprogress?: (event: object) => void } = {};
  status = 0;
  onload?: () => void;
  #url = '';
  open(_method: string, url: string) {
    this.#url = url;
  }
  abort() {}
  send(form: FormData) {
    uploads.push({
      url: this.#url,
      form,
      finish: (status) => {
        this.status = status;
        this.onload?.();
      },
      progress: (loaded, total) => this.upload.onprogress?.({ lengthComputable: true, loaded, total }),
    });
  }
}

beforeEach(() => {
  uploads.length = 0;
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
});
afterEach(() => vi.unstubAllGlobals());

const png = new File(['x'], 'photo.png', { type: 'image/png' });

async function fillPost(user: ReturnType<typeof userEvent.setup>) {
  await user.upload(await screen.findByLabelText('Image'), png);
  await user.type(screen.getByLabelText('Image description'), 'A staircase');
  await user.type(screen.getByLabelText('Caption'), 'What I saw');
}
const publishButton = () => screen.getByRole('button', { name: 'Publish evidence' });

describe('publishing', () => {
  it('is offered only to signed-in users and validates before any request', async () => {
    const { fetchMock, unmount } = renderApp('/');
    expect(screen.queryByLabelText('Image')).not.toBeInTheDocument();
    unmount();

    const app = renderApp('/', { user: 'alice' });
    await userEvent.click(await screen.findByRole('button', { name: 'Publish evidence' }));
    expect(screen.getByLabelText('Image')).toHaveFocus();
    expect(screen.getByLabelText('Image')).toHaveAccessibleDescription(/Choose an image/);
    expect(screen.getByLabelText('Caption')).toHaveAccessibleDescription('Write a caption.');
    expect(screen.getByLabelText('Image description')).toBeInvalid();
    for (const mock of [fetchMock, app.fetchMock]) expect(mock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false);
  });

  it('rejects a file that is too large as soon as it is chosen', async () => {
    renderApp('/', { user: 'alice' });
    const large = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
    await userEvent.upload(await screen.findByLabelText('Image'), large);
    expect(screen.getByLabelText('Image')).toHaveAccessibleDescription(/5 MiB or smaller/);
  });

  it('uploads directly with real progress, then saves only the reference', async () => {
    const user = userEvent.setup();
    const bodies: unknown[] = [];
    renderApp('/', {
      user: 'alice',
      data: { dossiers: [dossier] },
      routes: {
        'POST /api/v2/media/sign': () => json(signed),
        'POST /api/v2/posts': ({ body }) => (bodies.push(body), json(post('saved', { caption: 'What I saw', dossierId: 'handrail' }), 201)),
      },
    });
    await fillPost(user);
    await user.selectOptions(await screen.findByLabelText('Dossier (optional)'), 'handrail');
    await user.click(publishButton());

    await waitFor(() => expect(uploads).toHaveLength(1));
    expect(uploads[0]?.url).toBe(signed.uploadUrl);
    expect(uploads[0]?.form.get('file')).toBeInstanceOf(File);
    uploads[0]?.progress(1, 4);
    await waitFor(() => expect(screen.getByLabelText('Upload progress')).toHaveValue(25));

    uploads[0]?.finish(200);
    expect(await screen.findByText('Your evidence is published.')).toBeInTheDocument();
    expect(bodies).toEqual([
      { clientRequestId: expect.any(String), publicId: signed.fields.public_id, caption: 'What I saw', imageAlt: 'A staircase', dossierId: 'handrail' },
    ]);
    // The saved post is shown once, also when its live event follows.
    live.emit(postDelta(post('saved', { caption: 'What I saw', dossierId: 'handrail' })));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(screen.getByLabelText('Caption')).toHaveValue('');
  });

  it('retries a lost answer with the same request and without a second upload', async () => {
    const user = userEvent.setup();
    const bodies: { clientRequestId: string }[] = [];
    renderApp('/', {
      user: 'alice',
      routes: {
        'POST /api/v2/media/sign': () => json(signed),
        'POST /api/v2/posts': ({ body }) => {
          bodies.push(body as { clientRequestId: string });
          if (bodies.length === 1) throw new TypeError('connection lost');
          return json(post('saved'));
        },
      },
    });
    await fillPost(user);
    await user.click(publishButton());
    await waitFor(() => expect(uploads).toHaveLength(1));
    uploads[0]?.finish(200);
    expect(await screen.findByText(/Network error/)).toBeInTheDocument();
    expect(screen.getByLabelText('Caption')).toHaveValue('What I saw');

    await user.click(publishButton());
    expect(await screen.findByText('Your evidence is published.')).toBeInTheDocument();
    expect(uploads).toHaveLength(1);
    expect(bodies[1]).toEqual(bodies[0]);
  });

  it('signs a new upload after the provider rejected the file', async () => {
    const user = userEvent.setup();
    renderApp('/', { user: 'alice', routes: { 'POST /api/v2/media/sign': () => json(signed) } });
    await fillPost(user);
    await user.click(publishButton());
    await waitFor(() => expect(uploads).toHaveLength(1));
    uploads[0]?.finish(400);
    expect(await screen.findByText(/rejected the file \(HTTP 400\)/)).toBeInTheDocument();
    await user.click(publishButton());
    await waitFor(() => expect(uploads).toHaveLength(2));
  });
});

describe('petition', () => {
  const count = () => screen.getByTestId('petition-count').textContent;

  it('shows the signature at once and keeps the count of the server', async () => {
    let answer: (response: Response) => void = () => {};
    renderApp('/', {
      user: 'alice',
      data: { petition: petition({ count: 7, version: 8 }) },
      routes: { 'POST /api/v2/petition/sign': () => new Promise<Response>((resolve) => (answer = resolve)) },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Add demo signature' }));
    await waitFor(() => expect(count()).toBe('8'));
    // The live event of the same signature can arrive before the response. It must not count twice.
    live.emit({ entity: 'petition', committedAt: COMMITTED_AT, record: petition({ count: 8, version: 9 }) });
    await waitFor(() => expect(screen.getByText('Live events').nextSibling).toHaveTextContent(/^[1-9]/));
    expect(count()).toBe('8');
    answer(json({ petition: petition({ count: 12, version: 13 }), alreadySigned: false }));
    expect(await screen.findByText('Your demo signature is counted.')).toBeInTheDocument();
    expect(count()).toBe('12');
  });

  it('takes the signature back when the request fails', async () => {
    renderApp('/', {
      user: 'alice',
      data: { petition: petition({ count: 7, version: 8 }) },
      routes: { 'POST /api/v2/petition/sign': () => json({ error: 'Internal server error' }, 500) },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Add demo signature' }));
    expect(await screen.findByText(/Not signed\. Internal server error/)).toBeInTheDocument();
    expect(count()).toBe('7');
  });
});

describe('feed', () => {
  it('labels demo and verified posts and applies live changes', async () => {
    renderApp('/', { data: { posts: [post('demo', { isDemo: true, verification: 'verified' })] } });
    const demo = await screen.findByRole('article');
    expect(within(demo).getByText('Demo')).toBeInTheDocument();
    expect(within(demo).getByText('Verified (demo status)')).toBeInTheDocument();
    expect(within(demo).getByRole('img')).toHaveAccessibleName('Image of demo');

    live.emit(postDelta(post('live', { verification: 'verified' })));
    expect(await screen.findByText('Verified by a moderator')).toBeInTheDocument();
    live.emit(removal('demo'));
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(screen.getByText('Live events').nextSibling).toHaveTextContent(/^[2-9]/);
  });

  it('toggles a like, and offers no moderation to other members', async () => {
    renderApp('/', { user: 'bob', data: { posts: [post('a')] } });
    const like = await screen.findByRole('button', { name: 'Like the post by alice' });
    await userEvent.click(like);
    expect(like).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Verified' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete/ })).not.toBeInTheDocument();
  });

  it('lets a moderator verify and delete after a confirmation', async () => {
    renderApp('/', {
      user: 'mod',
      data: { posts: [post('a')] },
      routes: {
        'PATCH /api/v2/posts/a': ({ body }) => json(post('a', { version: 2, ...(body as object) })),
        'DELETE /api/v2/posts/a': () => new Response(null, { status: 204 }),
      },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Verified' }));
    expect(await screen.findByText('Verified by a moderator')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Delete the post by alice' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this post?' });
    expect(screen.getByRole('article')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete post' }));
    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument());
  });
});

describe('stories, dossiers and reels', () => {
  it('opens a story and wraps around at the end', async () => {
    renderApp('/', { data: { dossiers: [dossier] } });
    await userEvent.click(await screen.findByRole('button', { name: /Repaired/ }));
    const dialog = screen.getByRole('dialog', { name: 'Incident story' });
    expect(within(dialog).getByText('It holds.')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    expect(within(dialog).getByText('It moved.')).toBeInTheDocument();
  });

  it('loads a dossier from its address and shows only its evidence', async () => {
    renderApp('/dossier/handrail', {
      data: { posts: [post('other')], dossiers: [dossier] },
      routes: { 'GET /api/v2/dossiers/handrail': () => json({ dossier, posts: [post('inside', { dossierId: 'handrail' })] }) },
    });
    expect(await screen.findByRole('heading', { level: 1, name: 'Loose handrail' })).toBeInTheDocument();
    expect(screen.getByText(/Demo dossier/)).toBeInTheDocument();
    expect(await screen.findByText('Caption of inside')).toBeInTheDocument();
    expect(screen.queryByText('Caption of other')).not.toBeInTheDocument();
  });

  it('distinguishes a missing dossier from a failed request', async () => {
    const { unmount } = renderApp('/dossier/unknown');
    expect(await screen.findByText('This dossier does not exist or was removed.')).toBeInTheDocument();
    unmount();

    let calls = 0;
    renderApp('/dossier/handrail', {
      routes: { 'GET /api/v2/dossiers/handrail': () => ((calls += 1), calls === 1 ? json({ error: 'Internal server error' }, 500) : json({ dossier, posts: [] })) },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'Load the dossier again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Loose handrail' })).toBeInTheDocument();
  });

  it('describes a silent demo reel in text', async () => {
    const reel: Reel = {
      id: 'r',
      version: 1,
      authorUid: 'demo',
      authorName: 'Demo author',
      title: 'Handcam clip',
      description: 'Hands on a keyboard.',
      videoUrl: '/media/handcam-demo.webm',
      isDemo: true,
      createdAt: COMMITTED_AT,
    };
    renderApp('/reels', { data: { reels: [reel] } });
    const video = await screen.findByLabelText('Handcam clip', { selector: 'video' });
    expect(video).toHaveAccessibleDescription('Hands on a keyboard.');
    expect(video).toHaveAttribute('controls');
  });
});
