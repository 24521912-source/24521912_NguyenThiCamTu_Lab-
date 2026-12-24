import { resolveCanonical } from '@s3t/contracts';
import type { Delta, Dossier, Match, Petition, Post, Reaction, Reel, Snapshot, StandingsSnapshot, Streak } from '@s3t/contracts';

import type { Connection } from '../lib/pusher.ts';

export interface LiveData {
  posts: readonly Post[];
  reels: readonly Reel[];
  dossiers: readonly Dossier[];
  petition: Petition | null;
  matches: readonly Match[];
  standings: readonly StandingsSnapshot[];
  reactions: readonly Reaction[];
  streaks: readonly Streak[];
}

export interface LiveState {
  data: LiveData;
  hasLoaded: boolean;
  /** Set while the latest snapshot request has failed. */
  error: string | null;
  connection: Connection;
  removedPostIds: ReadonlySet<string>;
  /** Posts that arrived after the latest snapshot request started, so it may not contain them. */
  recentPostIds: ReadonlySet<string>;
}

export type LiveAction =
  | { type: 'snapshot-requested' }
  | { type: 'snapshot-loaded'; snapshot: Snapshot }
  | { type: 'snapshot-failed'; message: string }
  | { type: 'deltas-received'; deltas: readonly Delta[] }
  | { type: 'connection-changed'; connection: Connection };

export const initialLiveState: LiveState = {
  data: { posts: [], reels: [], dossiers: [], petition: null, matches: [], standings: [], reactions: [], streaks: [] },
  hasLoaded: false,
  error: null,
  connection: 'off',
  removedPostIds: new Set(),
  recentPostIds: new Set(),
};

interface LiveRecord {
  id: string;
  version: number;
}
interface DatedRecord extends LiveRecord {
  createdAt: string;
}

/** Keeps the newest version of each record. Returns `current` itself when nothing changed. */
function merge<T extends LiveRecord>(current: readonly T[], incoming: readonly T[]): readonly T[] {
  const merged = resolveCanonical([...current, ...incoming]);
  const isSame = merged.length === current.length && merged.every((record, index) => record === current[index]);
  return isSame ? current : merged;
}

function mergeNewestFirst<T extends DatedRecord>(current: readonly T[], incoming: readonly T[]): readonly T[] {
  const merged = merge(current, incoming);
  if (merged === current) return current;
  return [...merged].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || (a.id < b.id ? 1 : -1));
}

function mergePetition(current: Petition | null, incoming: Petition | null): Petition | null {
  return current && (!incoming || incoming.version <= current.version) ? current : incoming;
}

function applySnapshot(state: LiveState, snapshot: Snapshot): LiveState {
  const { data, removedPostIds, recentPostIds } = state;
  const listed = new Set(snapshot.posts.map((post) => post.id));
  const oldest = Date.parse(snapshot.posts.at(-1)?.createdAt ?? '');
  // A known post inside the snapshot's time range that it does not list was deleted while this page was offline.
  const known = data.posts.filter(
    (post) => listed.has(post.id) || recentPostIds.has(post.id) || Date.parse(post.createdAt) < oldest,
  );

  return {
    ...state,
    hasLoaded: true,
    error: null,
    data: {
      posts: mergeNewestFirst(known, snapshot.posts.filter((post) => !removedPostIds.has(post.id))),
      reels: mergeNewestFirst(data.reels, snapshot.reels),
      dossiers: snapshot.dossiers,
      petition: mergePetition(data.petition, snapshot.petition),
      matches: merge(data.matches, snapshot.matches),
      standings: merge(data.standings, snapshot.standings),
      reactions: mergeNewestFirst(data.reactions, snapshot.reactions),
      streaks: mergeNewestFirst(data.streaks, snapshot.streaks),
    },
  };
}

function applyDeltas(state: LiveState, deltas: readonly Delta[]): LiveState {
  const recordsOf = <E extends Delta['entity']>(entity: E) =>
    deltas.filter((delta): delta is Extract<Delta, { entity: E }> => delta.entity === entity);

  const removed = recordsOf('post-removed').map((delta) => delta.id);
  const removedPostIds = removed.length > 0 ? new Set([...state.removedPostIds, ...removed]) : state.removedPostIds;
  // A removal is final, even when an older insert arrives after it.
  const posts = recordsOf('post').map((delta) => delta.record).filter((post) => !removedPostIds.has(post.id));
  const { data } = state;
  const kept = removed.length > 0 ? data.posts.filter((post) => !removedPostIds.has(post.id)) : data.posts;

  return {
    ...state,
    removedPostIds,
    recentPostIds: posts.length > 0 ? new Set([...state.recentPostIds, ...posts.map((post) => post.id)]) : state.recentPostIds,
    data: {
      ...data,
      posts: mergeNewestFirst(kept, posts),
      reels: mergeNewestFirst(data.reels, recordsOf('reel').map((delta) => delta.record)),
      petition: recordsOf('petition').reduce((current, delta) => mergePetition(current, delta.record), data.petition),
      matches: merge(data.matches, recordsOf('match').map((delta) => delta.record)),
      standings: merge(data.standings, recordsOf('standings').map((delta) => delta.record)),
      reactions: mergeNewestFirst(data.reactions, recordsOf('reaction').map((delta) => delta.record)),
      streaks: mergeNewestFirst(data.streaks, recordsOf('streak').map((delta) => delta.record)),
    },
  };
}

/** Pure: the same state and action always give the same result, in any arrival order of the data. */
export function liveReducer(state: LiveState, action: LiveAction): LiveState {
  switch (action.type) {
    case 'snapshot-requested':
      return { ...state, error: null, recentPostIds: new Set() };
    case 'snapshot-loaded':
      return applySnapshot(state, action.snapshot);
    case 'snapshot-failed':
      return { ...state, error: action.message };
    case 'deltas-received':
      return action.deltas.length > 0 ? applyDeltas(state, action.deltas) : state;
    case 'connection-changed':
      return state.connection === action.connection ? state : { ...state, connection: action.connection };
  }
}
