import type { Post } from '@lab6-hw1/contracts';
import { useState } from 'react';

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

export function PostCard({ post }: { post: Post }) {
  // Personal marks for this tab only; the API stores no likes or verification.
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);
  const [shareMessage, setShareMessage] = useState('');

  async function share() {
    try {
      await navigator.clipboard.writeText(post.mediaUrl);
      setShareMessage('Image link copied.');
    } catch {
      setShareMessage('The link could not be copied.');
    }
  }

  return (
    <article className="card post" aria-labelledby={`author-${post._id}`}>
      <header>
        <h3 id={`author-${post._id}`}>{post.username}</h3>
        <time dateTime={post.createdAt}>{dateFormat.format(new Date(post.createdAt))}</time>
      </header>

      <img src={post.mediaUrl} alt={`Posted by ${post.username}: ${post.caption}`} loading="lazy" />
      <p className="post__caption">{post.caption}</p>

      <div className="actions">
        <button
          type="button"
          aria-pressed={liked}
          aria-label={`Like post by ${post.username}`}
          onClick={() => setLiked(!liked)}
        >
          Like
        </button>
        <button
          type="button"
          aria-pressed={verified}
          aria-label={`Verify post by ${post.username} (personal mark)`}
          onClick={() => setVerified(!verified)}
        >
          Verify
        </button>
        <button type="button" aria-label={`Share post by ${post.username}`} onClick={() => void share()}>
          Share
        </button>
        <span role="status" className="hint">
          {shareMessage}
        </span>
      </div>
    </article>
  );
}
