import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { Post } from '../src/features/feed/post.schema';
import { PostComposer } from '../src/features/upload/PostComposer';
import { makePost } from './fixtures';

const image = () => new File(['img'], 'photo.png', { type: 'image/png' });

function setup(submitPost = vi.fn<(data: FormData) => Promise<Post>>()) {
  const onPosted = vi.fn();
  const user = userEvent.setup({ applyAccept: false });
  render(<PostComposer onPosted={onPosted} submitPost={submitPost} />);
  return {
    user,
    onPosted,
    submitPost,
    caption: screen.getByLabelText('Caption'),
    media: screen.getByLabelText('Image'),
    submit: screen.getByRole('button', { name: 'Publish post' }),
  };
}

describe('PostComposer', () => {
  it('submits native FormData with the trimmed caption and file, then merges the post', async () => {
    const created = makePost('created');
    const { user, onPosted, submitPost, caption, media, submit } = setup(vi.fn().mockResolvedValue(created));

    await user.type(caption, '  Hello feed  ');
    await user.upload(media, image());
    await user.click(submit);

    await waitFor(() => expect(onPosted).toHaveBeenCalledWith(created));
    const data = submitPost.mock.calls[0]?.[0];
    expect(data).toBeInstanceOf(FormData);
    expect(data?.get('caption')).toBe('Hello feed');
    expect((data?.get('media') as File).name).toBe('photo.png');
    expect(screen.getByRole('status')).toHaveTextContent('Post published.');
    expect(caption).toHaveValue('');
  });

  it('does not submit invalid input and shows field errors', async () => {
    const { user, submitPost, caption, media, submit } = setup();

    await user.click(submit);
    expect(submitPost).not.toHaveBeenCalled();
    expect(caption).toHaveAttribute('aria-invalid', 'true');
    expect(caption).toHaveAccessibleDescription('Caption is required.');
    expect(media).toHaveAccessibleDescription(expect.stringContaining('Choose an image to upload.'));

    await user.type(caption, 'Hi');
    await user.upload(media, new File(['x'], 'notes.txt', { type: 'text/plain' }));
    await user.click(submit);
    expect(submitPost).not.toHaveBeenCalled();
    expect(media).toHaveAccessibleDescription(expect.stringContaining('PNG, JPEG, GIF or WebP image'));
  });

  it('blocks duplicate submissions while pending', async () => {
    let resolve!: (post: Post) => void;
    const { user, submitPost, caption, media, submit } = setup(
      vi.fn(() => new Promise<Post>((res) => (resolve = res))),
    );

    await user.type(caption, 'Once');
    await user.upload(media, image());
    await user.click(submit);
    await user.click(submit);
    await user.keyboard('{Enter}');

    expect(submitPost).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Publishing…' })).toBeDisabled();

    resolve(makePost('once'));
    await screen.findByText('Post published.');
    expect(screen.getByRole('button', { name: 'Publish post' })).toBeEnabled();
  });

  it('shows an error and keeps the input when the request fails', async () => {
    const { user, onPosted, caption, media, submit } = setup(
      vi.fn().mockRejectedValue(new Error('Network error: the post could not be sent.')),
    );

    await user.type(caption, 'Keep me');
    await user.upload(media, image());
    await user.click(submit);

    expect(await screen.findByRole('alert')).toHaveTextContent('Network error');
    expect(onPosted).not.toHaveBeenCalled();
    expect(caption).toHaveValue('Keep me');
    expect(screen.getByRole('button', { name: 'Publish post' })).toBeEnabled();
  });
});
