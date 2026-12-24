import type { Post } from '@s3t/contracts';

import { useLiveData, useLiveStatus } from '../state/LiveProvider.tsx';
import { PostCard } from './PostCard.tsx';

interface PostFeedProps {
  title: string;
  emptyText: string;
  /** Limits the feed to one dossier. */
  dossierId?: string;
}

export function PostFeed({ title, emptyText, dossierId }: PostFeedProps) {
  const { posts, dossiers } = useLiveData();
  const { hasLoaded, error } = useLiveStatus();
  const visible: readonly Post[] = dossierId ? posts.filter((post) => post.dossierId === dossierId) : posts;
  // A dossier page already names the dossier.
  const titles = new Map(dossierId ? [] : dossiers.map((dossier) => [dossier.id, dossier.title]));

  return (
    <section aria-labelledby="feed-title">
      <h2 id="feed-title">{title}</h2>
      <p className="hint">Posts are not fact-checked. “Verified” means that a moderator reviewed the post. Likes stay in this tab.</p>
      {visible.length === 0 && (hasLoaded || error) && <p>{hasLoaded ? emptyText : 'Posts will appear here once the data has loaded.'}</p>}
      <ul className="feed" aria-label="Posts">
        {visible.map((post, index) => (
          <li key={post.id}>
            <PostCard post={post} isFirst={index === 0} dossierTitle={titles.get(post.dossierId ?? '')} />
          </li>
        ))}
      </ul>
    </section>
  );
}
