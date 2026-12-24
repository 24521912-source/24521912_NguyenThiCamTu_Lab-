import type { Post } from '@lab6-hw1/contracts';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { PostFeed } from '../components/PostFeed';
import { StoriesCarousel } from '../components/StoriesCarousel';
import { usePosts } from '../hooks/usePosts';
import { makePost } from './fixtures';

function Feed() {
  const { posts, pending, status, retry } = usePosts();
  return <PostFeed posts={posts} pending={pending} status={status} onRetry={retry} />;
}

const mockFetch = (...responses: (() => Promise<Response>)[]) => {
  const fetchMock = vi.spyOn(globalThis, 'fetch');
  responses.forEach((response) => fetchMock.mockImplementationOnce(response));
  return fetchMock;
};
const json = (body: unknown, status = 200) => () => Promise.resolve(Response.json(body, { status }));

describe('PostFeed', () => {
  it('shows a loading state and then the validated posts', async () => {
    mockFetch(json([makePost('b'), makePost('a')] satisfies Post[]));
    render(<Feed />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading posts');
    const cards = await screen.findAllByRole('article');
    expect(cards.map((card) => within(card).getByRole('img').getAttribute('src'))).toEqual([
      makePost('b').mediaUrl,
      makePost('a').mediaUrl,
    ]);
  });

  it('shows an empty state', async () => {
    mockFetch(json([]));
    render(<Feed />);
    expect(await screen.findByText(/No posts yet/)).toBeInTheDocument();
  });

  it.each([
    ['an HTTP error', json({ error: 'x' }, 500), 'HTTP 500'],
    ['an invalid payload', json([{ _id: 1 }]), 'unexpected data'],
    ['a network failure', () => Promise.reject(new TypeError('failed')), 'Network error'],
  ])('reports %s and recovers with Try again', async (_label, response, message) => {
    mockFetch(response, json([makePost('a')]));
    render(<Feed />);

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('article')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('offers Like, Verify and Share as real buttons', async () => {
    const user = userEvent.setup();
    mockFetch(json([makePost('a')]));
    render(<Feed />);

    const like = await screen.findByRole('button', { name: 'Like post by alice' });
    const verify = screen.getByRole('button', { name: /^Verify post by alice/ });
    expect(like).toHaveAttribute('aria-pressed', 'false');

    like.focus();
    await user.keyboard('{Enter}');
    expect(like).toHaveAttribute('aria-pressed', 'true');
    expect(verify).toHaveAttribute('aria-pressed', 'false');

    await user.click(screen.getByRole('button', { name: 'Share post by alice' }));
    expect(await screen.findByText('Image link copied.')).toBeInTheDocument();
    await expect(navigator.clipboard.readText()).resolves.toBe(makePost('a').mediaUrl);
  });
});

describe('StoriesCarousel', () => {
  it('labels the content as sample and moves between stories with arrow keys', async () => {
    const user = userEvent.setup();
    render(<StoriesCarousel />);
    expect(screen.getByText('Sample content')).toBeInTheDocument();

    const stories = within(screen.getByRole('list')).getAllByRole('button');
    stories[0]?.focus();
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowLeft}');
    expect(stories[1]).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(stories[0]).toHaveFocus();
  });
});
