import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_UPLOAD_BYTES } from '../src/schemas/media';

const getIdToken = vi.hoisted(() => vi.fn<() => Promise<string>>());
vi.mock('../src/auth/auth', () => ({ getIdToken }));

const { UploadError, uploadMedia } = await import('../src/services/mediaUpload');

/** Controlled stand-in for the browser XHR used for the storage PUT; no network involved. */
class FakeXhr {
  static instances: FakeXhr[] = [];
  static respondWith: number | 'network-error' = 200;

  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: unknown = null;
  status = 0;
  upload: { onprogress: ((event: ProgressEvent) => void) | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXhr.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: unknown) {
    this.body = body;
    queueMicrotask(() => {
      if (FakeXhr.respondWith === 'network-error') {
        this.onerror?.();
        return;
      }
      this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 2 } as ProgressEvent);
      this.status = FakeXhr.respondWith;
      this.onload?.();
    });
  }
}

const SIGNED = {
  uploadUrl: 'https://account.r2.cloudflarestorage.com/bucket/media/u/1.png?X-Amz-Signature=abc',
  publicUrl: 'https://cdn.example.com/media/u/1.png',
};

const fetchMock = vi.fn<typeof fetch>();

function imageFile(type = 'image/png', size = 2048) {
  return new File([new Uint8Array(size)], 'photo.png', { type });
}

beforeEach(() => {
  FakeXhr.instances = [];
  FakeXhr.respondWith = 200;
  getIdToken.mockResolvedValue('id-token');
  fetchMock.mockResolvedValue(Response.json(SIGNED));
  vi.stubGlobal('fetch', fetchMock);
  vi.stubGlobal('XMLHttpRequest', FakeXhr);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('uploadMedia', () => {
  it('signs with the Firebase ID token and PUTs the raw file directly to storage', async () => {
    const file = imageFile();
    const progress = vi.fn();

    await expect(uploadMedia(file, progress)).resolves.toBe(SIGNED.publicUrl);

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('/api/v2/media/sign');
    expect(init?.method).toBe('POST');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer id-token');
    expect(JSON.parse(String(init?.body))).toEqual({ mimeType: 'image/png', size: 2048 });

    const [xhr] = FakeXhr.instances;
    expect(xhr?.method).toBe('PUT');
    expect(xhr?.url).toBe(SIGNED.uploadUrl);
    expect(xhr?.headers).toEqual({ 'Content-Type': 'image/png' });
    expect(xhr?.body).toBe(file);
    expect(progress.mock.calls).toEqual([[0.5], [1]]);
  });

  it.each([
    ['unsupported type', imageFile('image/gif')],
    ['oversized file', imageFile('image/png', MAX_UPLOAD_BYTES + 1)],
    ['empty file', imageFile('image/png', 0)],
  ])('rejects an %s before requesting a signature', async (_label, file) => {
    await expect(uploadMedia(file)).rejects.toBeInstanceOf(UploadError);
    expect(getIdToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not call the API when the user is signed out', async () => {
    getIdToken.mockRejectedValue(new Error('You must be signed in to upload media.'));

    await expect(uploadMedia(imageFile())).rejects.toThrow('signed in');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([401, 400, 500])('stops when signing fails with HTTP %i', async (status) => {
    fetchMock.mockResolvedValue(Response.json({ error: 'nope' }, { status }));

    await expect(uploadMedia(imageFile())).rejects.toBeInstanceOf(UploadError);
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it.each([
    ['missing publicUrl', { uploadUrl: SIGNED.uploadUrl }],
    ['non-HTTPS upload URL', { ...SIGNED, uploadUrl: 'http://evil.test/upload' }],
    ['non-JSON body', 'not json'],
  ])('rejects a signing response with %s', async (_label, body) => {
    fetchMock.mockResolvedValue(
      typeof body === 'string' ? new Response(body) : Response.json(body),
    );

    await expect(uploadMedia(imageFile())).rejects.toThrow('invalid upload authorization');
    expect(FakeXhr.instances).toHaveLength(0);
  });

  it('accepts plain HTTP only for a loopback development storage server', async () => {
    fetchMock.mockResolvedValue(
      Response.json({
        uploadUrl: 'http://127.0.0.1:9000/lab6-media/media/u/1.png?X-Amz-Signature=abc',
        publicUrl: 'http://127.0.0.1:9000/lab6-media/media/u/1.png',
      }),
    );

    await expect(uploadMedia(imageFile())).resolves.toBe('http://127.0.0.1:9000/lab6-media/media/u/1.png');
  });

  it('explains that the service is unavailable on a 5xx signing response', async () => {
    fetchMock.mockResolvedValue(new Response('', { status: 500 }));

    await expect(uploadMedia(imageFile())).rejects.toThrow('The upload service is unavailable (HTTP 500)');
  });

  it('rejects when storage refuses the PUT', async () => {
    FakeXhr.respondWith = 403;

    await expect(uploadMedia(imageFile())).rejects.toThrow('Storage rejected the upload (HTTP 403).');
  });

  it('rejects on a network failure during the PUT', async () => {
    FakeXhr.respondWith = 'network-error';

    await expect(uploadMedia(imageFile())).rejects.toThrow('Network error');
  });
});
