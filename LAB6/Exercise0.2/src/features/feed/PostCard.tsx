import { useState } from 'react';

import type { Post } from './post.schema';

const dateFormatter = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
});

interface PostCardProps {
  post: Post;
}

export function PostCard({ post }: PostCardProps) {
  // Local UI state; it stays attached to the right post because the list is keyed by _id.
  const [liked, setLiked] = useState(false);

  return (
    <article className="post-card" aria-labelledby={`post-${post._id}-author`}>
      <header className="post-card__header">
        <h2 className="post-card__author" id={`post-${post._id}-author`}>
          {post.username}
        </h2>
        <time dateTime={post.createdAt}>{dateFormatter.format(new Date(post.createdAt))} UTC</time>
      </header>

      <img
        className="post-card__media"
        src={post.mediaUrl}
        alt={post.caption ? `Image for: ${post.caption}` : `Image shared by ${post.username}`}
        loading="lazy"
      />

      {post.caption && <p className="post-card__caption">{post.caption}</p>}

      <div className="post-card__actions">
        <button
          type="button"
          className="post-card__like"
          aria-pressed={liked}
          aria-label={`Like post by ${post.username}`}
          onClick={() => setLiked((value) => !value)}
        >
          <span aria-hidden="true">{liked ? '♥' : '♡'}</span> {liked ? 'Liked' : 'Like'}
        </button>
      </div>
    </article>
  );
}
