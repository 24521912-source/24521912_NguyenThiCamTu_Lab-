import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_UPLOAD_BYTES } from '../src/schemas/media';

const uploadMedia = vi.hoisted(() => vi.fn<(file: File, onProgress?: (fraction: number) => void) => Promise<string>>());
vi.mock('../src/services/mediaUpload', () => ({ uploadMedia }));
const createPost = vi.hoisted(() => vi.fn<(caption: string, mediaUrl: string) => Promise<unknown>>());
vi.mock('../src/services/posts', () => ({ createPost }));

const { MediaUploadForm } = await import('../src/components/MediaUploadForm');

const MEDIA_URL = 'https://cdn.example.com/media/u/1.png';

function png(size = 1024) {
  return new File([new Uint8Array(size)], 'photo.png', { type: 'image/png' });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function fillForm(file: File = png(), caption = 'Evidence photo') {
  const user = userEvent.setup({ applyAccept: false });
  render(<MediaUploadForm />);
  await user.upload(screen.getByLabelText('Image'), file);
  if (caption) await user.type(screen.getByLabelText('Caption'), caption);
  return user;
}

beforeEach(() => {
  uploadMedia.mockReset();
  createPost.mockReset();
  createPost.mockImplementation(async (caption, mediaUrl) => ({ _id: '1', caption, mediaUrl }));
});

describe('MediaUploadForm', () => {
  it('exposes labelled controls and a named form', () => {
    render(<MediaUploadForm />);

    expect(screen.getByRole('form', { name: 'Upload an image' })).toBeInTheDocument();
    expect(screen.getByLabelText('Image')).toHaveAttribute('type', 'file');
    expect(screen.getByLabelText('Image')).toHaveAccessibleDescription('JPEG, PNG or WebP, up to 5 MiB.');
    expect(screen.getByRole('textbox', { name: 'Caption' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeEnabled();
  });

  it.each([
    ['an unsupported type', new File(['x'], 'doc.pdf', { type: 'application/pdf' }), 'Only JPEG, PNG or WebP'],
    ['an oversized image', png(MAX_UPLOAD_BYTES + 1), '5 MiB limit'],
  ])('rejects %s on selection without uploading', async (_label, file, message) => {
    const user = await fillForm(file);

    expect(screen.getByRole('alert')).toHaveTextContent(message);
    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(uploadMedia).not.toHaveBeenCalled();
  });

  it('requires a caption before uploading', async () => {
    const user = await fillForm(png(), '');

    await user.click(screen.getByRole('button', { name: 'Upload' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Write a caption');
    expect(uploadMedia).not.toHaveBeenCalled();
  });

  it('shows progress while pending, blocks duplicate submits and reports success', async () => {
    const upload = deferred<string>();
    uploadMedia.mockImplementation((_file, onProgress) => {
      onProgress?.(0.4);
      return upload.promise;
    });
    const user = await fillForm();
    const button = screen.getByRole('button', { name: 'Upload' });

    await user.click(button);
    await user.click(button);

    expect(uploadMedia).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Uploading…' })).toBeDisabled();
    expect(screen.getByRole('progressbar', { name: 'Upload progress' })).toHaveValue(40);
    expect(screen.getByRole('status')).toHaveTextContent('Uploading image…');
    expect(createPost).not.toHaveBeenCalled();

    upload.resolve(MEDIA_URL);

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Post published.'));
    expect(createPost).toHaveBeenCalledExactlyOnceWith('Evidence photo', MEDIA_URL);
    expect(screen.getByRole('link', { name: 'View image' })).toHaveAttribute('href', MEDIA_URL);
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Caption' })).toHaveValue('');
  });

  it('shows the error and allows a retry after a failed upload', async () => {
    uploadMedia.mockRejectedValueOnce(new Error('Storage rejected the upload (HTTP 403).'));
    uploadMedia.mockResolvedValueOnce(MEDIA_URL);
    const user = await fillForm();

    await user.click(screen.getByRole('button', { name: 'Upload' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 403');
    expect(screen.getByRole('status')).not.toHaveTextContent('Post published');
    expect(createPost).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Upload' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Post published.'));
    expect(uploadMedia).toHaveBeenCalledTimes(2);
  });

  it('reports a metadata failure after a successful upload without claiming success', async () => {
    uploadMedia.mockResolvedValue(MEDIA_URL);
    createPost.mockRejectedValue(new Error('The image was uploaded but the post could not be saved (HTTP 400).'));
    const user = await fillForm();

    await user.click(screen.getByRole('button', { name: 'Upload' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be saved');
    expect(screen.getByRole('status')).not.toHaveTextContent('Post published');
    expect(screen.getByRole('button', { name: 'Upload' })).toBeEnabled();
  });

  it('can be completed with the keyboard alone', async () => {
    uploadMedia.mockResolvedValue(MEDIA_URL);
    const user = await fillForm();

    screen.getByLabelText('Image').focus();
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Caption' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('button', { name: 'Upload' })).toHaveFocus();
    await user.keyboard('{Enter}');

    await waitFor(() => expect(uploadMedia).toHaveBeenCalledTimes(1));
  });
});
