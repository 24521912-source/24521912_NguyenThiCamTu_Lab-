import type { Post } from '@lab6-hw1/contracts';
import { expect, it, vi } from 'vitest';

import { createPostPublisher } from '../services/realtime.js';

const post: Post = {
  _id: '1',
  authorUid: 'alice-uid',
  username: 'alice',
  caption: 'Caption',
  mediaUrl: 'https://res.cloudinary.com/demo/image/upload/a.png',
  createdAt: '2026-12-24T08:00:00.000Z',
};

it('sends the canonical post on the agreed channel and event', async () => {
  const trigger = vi.fn().mockResolvedValue({ status: 200 });
  await createPostPublisher({ trigger })(post);
  expect(trigger).toHaveBeenCalledExactlyOnceWith('posts', 'inserted', post);
});

it('logs a failed publish without the signed URL and does not reject', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  const failure = Object.assign(new Error('timeout'), { url: 'https://api.pusher.test/?auth_signature=abc' });

  await expect(createPostPublisher({ trigger: vi.fn().mockRejectedValue(failure) })(post)).resolves.toBeUndefined();
  expect(log).toHaveBeenCalledExactlyOnceWith('Realtime publish failed:', 'timeout');
});
