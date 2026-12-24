import { demoRecords } from '@s3t/contracts';
import type { Delta, Petition, Post, Snapshot } from '@s3t/contracts';

export const COMMITTED_AT = '2026-12-24T09:00:00.000Z';

export function post(id: string, change: Partial<Post> = {}): Post {
  return {
    id,
    version: 1,
    authorUid: 'alice-uid',
    authorName: 'alice',
    caption: `Caption of ${id}`,
    imageUrl: `https://res.cloudinary.com/demo/image/upload/${id}.png`,
    imageAlt: `Image of ${id}`,
    dossierId: null,
    verification: 'unverified',
    isDemo: false,
    createdAt: '2026-12-24T08:00:00.000Z',
    ...change,
  };
}

export const petition = (change: Partial<Petition> = {}): Petition => ({
  id: 'demo-petition',
  version: 1,
  title: 'Demo petition',
  description: 'A demo counter.',
  goal: 100,
  count: 0,
  isDemo: true,
  ...change,
});

export const snapshot = (change: Partial<Snapshot> = {}): Snapshot => ({
  posts: [],
  reels: [],
  dossiers: [],
  petition: petition(),
  streaks: [],
  ...demoRecords,
  ...change,
});

export const postDelta = (record: Post): Delta => ({ entity: 'post', committedAt: COMMITTED_AT, record });
export const removal = (id: string): Delta => ({ entity: 'post-removed', committedAt: COMMITTED_AT, id });
