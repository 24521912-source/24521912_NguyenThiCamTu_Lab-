import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { FeedList } from '../src/features/feed/FeedList';
import { makePost } from './fixtures';

const noop = () => {};

describe('FeedList', () => {
  it('renders each post as an article without React key warnings', () => {
    const consoleError = vi.spyOn(console, 'error');
    render(<FeedList posts={[makePost('a'), makePost('b')]} status="ready" error={null} onRetry={noop} />);

    const list = screen.getByRole('list', { name: 'Posts' });
    expect(within(list).getAllByRole('article')).toHaveLength(2);
    expect(screen.getByRole('heading', { name: 'user_a' })).toBeInTheDocument();
    expect(consoleError).not.toHaveBeenCalled();
  });

  it('shows loading, empty and error states', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<FeedList posts={[]} status="loading" error={null} onRetry={onRetry} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading posts');

    rerender(<FeedList posts={[]} status="ready" error={null} onRetry={onRetry} />);
    expect(screen.getByText('No posts yet.')).toBeInTheDocument();

    rerender(<FeedList posts={[]} status="error" error="Failed to load posts (HTTP 500)." onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('HTTP 500');
    await userEvent.click(screen.getByRole('button', { name: 'Retry loading posts' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('toggles the like button with the keyboard', async () => {
    const user = userEvent.setup();
    render(<FeedList posts={[makePost('a')]} status="ready" error={null} onRetry={noop} />);

    const like = screen.getByRole('button', { name: 'Like post by user_a' });
    expect(like).toHaveAttribute('type', 'button');
    expect(like).toHaveAttribute('aria-pressed', 'false');

    await user.tab();
    expect(like).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(like).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard(' ');
    expect(like).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps per-post UI state on the same post when a new post is prepended', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <FeedList posts={[makePost('a'), makePost('b')]} status="ready" error={null} onRetry={noop} />,
    );

    await user.click(screen.getByRole('button', { name: 'Like post by user_a' }));
    rerender(
      <FeedList posts={[makePost('new'), makePost('a'), makePost('b')]} status="ready" error={null} onRetry={noop} />,
    );

    expect(screen.getByRole('button', { name: 'Like post by user_a' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Like post by user_new' })).toHaveAttribute('aria-pressed', 'false');
  });
});
