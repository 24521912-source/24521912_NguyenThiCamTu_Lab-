import { postSchema } from '@s3t/contracts';
import type { Post } from '@s3t/contracts';
import { memo, useState } from 'react';
import { Link } from 'react-router';
import { z } from 'zod';

import { useAuth } from '../auth/AuthProvider.tsx';
import { Dialog } from '../components/Dialog.tsx';
import { formatDateTime } from '../lib/format.ts';
import { errorMessage, requestAsUser } from '../lib/http.ts';
import { useLiveActions } from '../state/LiveProvider.tsx';

function VerificationBadge({ post }: { post: Post }) {
  if (post.verification !== 'verified') return null;
  return <span className="tag tag--ok">{post.isDemo ? 'Verified (demo status)' : 'Verified by a moderator'}</span>;
}

function ShareButton({ post }: { post: Post }) {
  const [message, setMessage] = useState('');

  async function share() {
    try {
      await navigator.clipboard.writeText(new URL(post.imageUrl, window.location.origin).href);
      setMessage('Image link copied.');
    } catch {
      setMessage('The link could not be copied.');
    }
  }

  return (
    <>
      <button type="button" aria-label={`Share the post by ${post.authorName}`} onClick={() => void share()}>
        Share
      </button>
      <span role="status" className="hint">
        {message}
      </span>
    </>
  );
}

/** Shown to the author and to moderators. The API decides who may actually do this. */
function ManageButtons({ post, isModerator }: { post: Post; isModerator: boolean }) {
  const { apply } = useLiveActions();
  const [isConfirming, setIsConfirming] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const path = `/api/v2/posts/${post.id}`;
  const isVerified = post.verification === 'verified';

  async function run(action: () => Promise<void>) {
    if (isBusy) return;
    setIsBusy(true);
    setFailure(null);
    try {
      await action();
    } catch (error: unknown) {
      setFailure(errorMessage(error));
    } finally {
      setIsBusy(false);
    }
  }

  const toggleVerification = () =>
    run(async () => {
      const body = { verification: isVerified ? 'unverified' : 'verified' };
      const record = await requestAsUser('PATCH', path, postSchema, { body });
      apply([{ entity: 'post', committedAt: new Date().toISOString(), record }]);
    });
  const remove = () =>
    run(async () => {
      await requestAsUser('DELETE', path, z.null());
      apply([{ entity: 'post-removed', committedAt: new Date().toISOString(), id: post.id }]);
    });

  return (
    <>
      {isModerator && (
        <button type="button" aria-pressed={isVerified} aria-disabled={isBusy} onClick={() => void toggleVerification()}>
          Verified
        </button>
      )}
      <button type="button" aria-haspopup="dialog" aria-label={`Delete the post by ${post.authorName}`} onClick={() => setIsConfirming(true)}>
        Delete
      </button>
      {isConfirming && (
        <Dialog title="Delete this post?" onClose={() => setIsConfirming(false)}>
          <p>“{post.caption}” and its image will be removed for everyone. This cannot be undone.</p>
          {failure && (
            <p role="alert" className="error">
              {failure}
            </p>
          )}
          <button type="button" className="danger" aria-disabled={isBusy} onClick={() => void remove()}>
            Delete post
          </button>
        </Dialog>
      )}
      {failure && !isConfirming && (
        <p role="alert" className="error">
          {failure}
        </p>
      )}
    </>
  );
}

/** Memoized: a new post must not render the ones already shown. */
export const PostCard = memo(function PostCard({ post, dossierTitle, isFirst }: { post: Post; dossierTitle?: string; isFirst: boolean }) {
  const auth = useAuth();
  // A personal mark for this tab only; the API stores no likes.
  const [isLiked, setIsLiked] = useState(false);
  const isModerator = auth.status === 'signed-in' && auth.role === 'moderator';
  const isAuthor = auth.status === 'signed-in' && auth.uid === post.authorUid;

  return (
    <article className="panel post" aria-labelledby={`post-${post.id}`}>
      <header>
        <h3 id={`post-${post.id}`}>
          {post.authorName}
          {post.isDemo && <span className="tag">Demo</span>}
          <VerificationBadge post={post} />
        </h3>
        <time className="muted" dateTime={post.createdAt}>
          {formatDateTime(post.createdAt)}
        </time>
      </header>
      <img src={post.imageUrl} alt={post.imageAlt} loading={isFirst ? 'eager' : 'lazy'} width={640} height={360} />
      <p className="post__caption">{post.caption}</p>
      {post.dossierId && dossierTitle && (
        <p>
          Dossier: <Link to={`/dossier/${post.dossierId}`}>{dossierTitle}</Link>
        </p>
      )}
      <div className="actions">
        <button type="button" aria-pressed={isLiked} aria-label={`Like the post by ${post.authorName}`} onClick={() => setIsLiked(!isLiked)}>
          Like
        </button>
        <ShareButton post={post} />
        {(isAuthor || isModerator) && <ManageButtons post={post} isModerator={isModerator} />}
      </div>
    </article>
  );
});
