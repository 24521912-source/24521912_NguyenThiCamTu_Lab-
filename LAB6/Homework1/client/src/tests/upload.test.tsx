import { MAX_UPLOAD_BYTES } from '@lab6-hw1/contracts';
import type { SignMediaResponse } from '@lab6-hw1/contracts';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EvidenceUploadForm } from '../components/EvidenceUploadForm';
import { PostFeed } from '../components/PostFeed';
import { usePosts } from '../hooks/usePosts';
import { makePost } from './fixtures';

vi.mock('../auth/auth', () => ({ getIdToken: () => Promise.resolve('id-token') }));

const SIGNED: SignMediaResponse = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  fields: {
    allowed_formats: 'jpg,png,webp',
    overwrite: 'false',
    public_id: 'evidence-feed/alice/new',
    timestamp: '1700000000',
    api_key: '1234',
    signature: 'signature',
  },
  expiresAt: '2026-12-24T09:00:00.000Z',
};
const SAVED = makePost('new', { caption: 'What I saw' });

/** Test double driven by hand: each event stands for one the browser would fire. */
class FakeXhr {
  static last: FakeXhr | undefined;
  upload: { onprogress?: (event: object) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  status = 0;
  open = vi.fn();
  send = vi.fn();
  setRequestHeader = vi.fn();
  constructor() {
    FakeXhr.last = this;
  }
}

function App() {
  const { posts, pending, status, retry, submitEvidence } = usePosts();
  return (
    <>
      <EvidenceUploadForm pending={pending} onSubmit={submitEvidence} />
      <PostFeed posts={posts} pending={pending} status={status} onRetry={retry} />
    </>
  );
}

const calls: { url: string; init?: RequestInit }[] = [];
let createResponse: () => Promise<Response>;

beforeEach(() => {
  calls.length = 0;
  FakeXhr.last = undefined;
  createResponse = () => Promise.resolve(Response.json(SAVED, { status: 201 }));
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(globalThis, 'fetch').mockImplementation((input, init) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith('/media/sign')) return Promise.resolve(Response.json(SIGNED));
    if (init?.method === 'POST') return createResponse();
    return Promise.resolve(Response.json([makePost('old')]));
  });
});

const png = (size = 4) => new File([new Uint8Array(size)], 'photo.png', { type: 'image/png' });
const mutations = () => calls.filter((call) => call.init?.method === 'POST').map((call) => call.url);

async function submit(file = png()) {
  const user = userEvent.setup();
  render(<App />);
  await screen.findByText('Caption old');
  await user.upload(screen.getByLabelText('Image'), file);
  await user.type(screen.getByLabelText('Caption'), ' What I saw ');
  await user.click(screen.getByRole('button', { name: 'Publish evidence' }));
  await waitFor(() => expect(FakeXhr.last?.send).toHaveBeenCalled());
  const xhr = FakeXhr.last;
  if (!xhr) throw new Error('no upload started');
  return { user, xhr };
}

const finish = (xhr: FakeXhr, status: number) =>
  act(async () => {
    xhr.status = status;
    xhr.onload?.();
  });

describe('evidence submission', () => {
  it('sends the file to storage only, reports real progress and replaces the pending post', async () => {
    const { xhr } = await submit();

    // Request shape
    expect(xhr.open).toHaveBeenCalledWith('POST', SIGNED.uploadUrl);
    expect(xhr.setRequestHeader).not.toHaveBeenCalled();
    const form = xhr.send.mock.calls[0]?.[0] as FormData;
    const { file, ...fields } = Object.fromEntries(form);
    expect(fields).toEqual(SIGNED.fields);
    expect(file).toBeInstanceOf(File);
    expect(JSON.parse(String(calls.find((call) => call.url.endsWith('/sign'))?.init?.body))).toEqual({
      mimeType: 'image/png',
      size: 4,
    });

    // Progress follows byte events and nothing else
    const bar = screen.getByRole('progressbar', { name: 'Upload progress' });
    expect(bar).toHaveAttribute('value', '0');
    act(() => xhr.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 }));
    expect(bar).toHaveAttribute('value', '25');

    // Optimistic post, not yet saved
    expect(screen.getByRole('article', { name: 'Your post' })).toHaveTextContent('Not published yet');
    expect(mutations()).toEqual(['/api/v2/media/sign']);

    await finish(xhr, 200);

    expect(await screen.findByText('Your evidence is published.')).toBeInTheDocument();
    expect(screen.queryByText('Not published yet')).not.toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.getAllByText('What I saw')).toHaveLength(1);
    expect(screen.getByLabelText('Caption')).toHaveValue('');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:preview');

    const create = calls.at(-1)?.init;
    expect(JSON.parse(String(create?.body))).toEqual({ caption: 'What I saw', publicId: SIGNED.fields.public_id });
    expect(create?.headers).toMatchObject({ Authorization: 'Bearer id-token' });
  });

  it.each([
    ['storage rejects the file', (xhr: FakeXhr) => finish(xhr, 400), /rejected the image \(HTTP 400\)/],
    ['the network drops', (xhr: FakeXhr) => act(async () => xhr.onerror?.()), /Network error while uploading/],
  ])('rolls back without creating a post when %s', async (_label, fail, message) => {
    const { xhr } = await submit();
    await fail(xhr);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.queryByText('Not published yet')).not.toBeInTheDocument();
    expect(mutations()).toEqual(['/api/v2/media/sign']);
    expect(screen.getByLabelText('Caption')).toHaveValue(' What I saw ');
  });

  it('rolls back when the post cannot be saved, and can be submitted again', async () => {
    createResponse = () => Promise.resolve(Response.json({ error: 'Storage is down' }, { status: 502 }));
    const { user, xhr } = await submit();
    await finish(xhr, 200);

    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is down (HTTP 502).');
    expect(screen.getAllByRole('article')).toHaveLength(1);

    createResponse = () => Promise.resolve(Response.json(SAVED, { status: 201 }));
    await user.click(screen.getByRole('button', { name: 'Publish evidence' }));
    await waitFor(() => expect(FakeXhr.last).not.toBe(xhr));
    if (FakeXhr.last) await finish(FakeXhr.last, 200);
    expect(await screen.findByText('Your evidence is published.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('ignores a second submit while one is running', async () => {
    const { user } = await submit();
    await user.click(screen.getByRole('button', { name: 'Publishing…' }));
    expect(mutations()).toEqual(['/api/v2/media/sign']);
  });
});

describe('form validation', () => {
  it.each([
    ['a GIF', new File(['x'], 'a.gif', { type: 'image/gif' }), 'Choose a JPEG, PNG or WebP image.'],
    ['an empty file', png(0), 'The selected file is empty.'],
    ['a file over 5 MiB', png(MAX_UPLOAD_BYTES + 1), 'The image must be 5 MiB or smaller.'],
  ])('rejects %s before any request', async (_label, file, message) => {
    render(<App />);
    await screen.findByText('Caption old');
    const input = screen.getByLabelText('Image');
    fireEvent.change(input, { target: { files: [file] } });
    expect(input).toHaveAccessibleDescription(expect.stringContaining(message));

    await userEvent.type(screen.getByLabelText('Caption'), 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Publish evidence' }));
    expect(input).toHaveFocus();
    expect(mutations()).toEqual([]);
  });

  it('requires an image and a caption', async () => {
    render(<App />);
    await screen.findByText('Caption old');
    await userEvent.click(screen.getByRole('button', { name: 'Publish evidence' }));

    expect(screen.getByLabelText('Image')).toBeInvalid();
    expect(screen.getByLabelText('Caption')).toHaveAccessibleDescription('Write a caption.');
    expect(mutations()).toEqual([]);
  });
});
