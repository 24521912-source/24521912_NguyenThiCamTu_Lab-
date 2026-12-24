import { describe, expect, it } from 'vitest';

import { demoRecords, demoUpdates, TRACKED_TEAM } from '../data/demoFixtures.ts';
import { resolveCanonical } from './canonical.ts';
import { matchSchema, reactionStorySchema, standingsSnapshotSchema } from './schemas.ts';

const completedMatch = {
  id: 'm1',
  version: 1,
  kickoffAt: '2026-12-06T15:00:00Z',
  status: 'completed',
  homeTeam: { id: 'a', name: 'A' },
  awayTeam: { id: 'b', name: 'B' },
  homeScore: 1,
  awayScore: 0,
};

const row = {
  teamId: 'a',
  teamName: 'A',
  rank: 1,
  won: 1,
  drawn: 0,
  lost: 0,
  goalsFor: 1,
  goalsAgainst: 0,
  points: 3,
};
const snapshot = { id: 's1', version: 1, takenAt: '2026-12-06T18:00:00Z', rows: [row] };

const story = {
  id: 'r1',
  version: 1,
  matchId: 'm1',
  authorLabel: 'Fan',
  text: 'Oh well.',
  createdAt: '2026-12-06T17:00:00Z',
  isSample: true,
};

describe('matchSchema', () => {
  it('accepts a completed match and a scheduled match without scores', () => {
    expect(matchSchema.safeParse(completedMatch).success).toBe(true);
    expect(
      matchSchema.safeParse({ ...completedMatch, status: 'scheduled', homeScore: null, awayScore: null }).success,
    ).toBe(true);
  });

  it.each([
    ['negative score', { homeScore: -1 }],
    ['fractional score', { homeScore: 1.5 }],
    ['score as text', { homeScore: '1' }],
    ['completed match without a score', { awayScore: null }],
    ['scheduled match with a score', { status: 'scheduled' }],
    ['unknown status', { status: 'finished' }],
    ['invalid date', { kickoffAt: '6 December' }],
    ['team playing itself', { awayTeam: completedMatch.homeTeam }],
    ['empty ID', { id: ' ' }],
    ['version zero', { version: 0 }],
  ])('rejects a %s', (_name, change) => {
    expect(matchSchema.safeParse({ ...completedMatch, ...change }).success).toBe(false);
  });
});

describe('standingsSnapshotSchema', () => {
  it('accepts official and missing ranks', () => {
    expect(standingsSnapshotSchema.safeParse(snapshot).success).toBe(true);
    expect(standingsSnapshotSchema.safeParse({ ...snapshot, rows: [{ ...row, rank: null }] }).success).toBe(true);
  });

  it.each([
    ['duplicate team', { rows: [row, row] }],
    ['rank zero', { rows: [{ ...row, rank: 0 }] }],
    ['negative win count', { rows: [{ ...row, won: -1 }] }],
    ['missing rows', { rows: undefined }],
    ['invalid timestamp', { takenAt: 'yesterday' }],
  ])('rejects a %s', (_name, change) => {
    expect(standingsSnapshotSchema.safeParse({ ...snapshot, ...change }).success).toBe(false);
  });
});

describe('reactionStorySchema', () => {
  it('accepts a story linked to a match', () => {
    expect(reactionStorySchema.safeParse(story).success).toBe(true);
  });

  it.each([
    ['missing match ID', { matchId: undefined }],
    ['blank text', { text: '   ' }],
    ['text over 500 characters', { text: 'a'.repeat(501) }],
    ['missing sample flag', { isSample: undefined }],
  ])('rejects a %s', (_name, change) => {
    expect(reactionStorySchema.safeParse({ ...story, ...change }).success).toBe(false);
  });
});

describe('resolveCanonical', () => {
  it('keeps the highest version regardless of arrival order', () => {
    const old = { id: 'x', version: 1 };
    const corrected = { id: 'x', version: 2 };
    expect(resolveCanonical([old, corrected])).toEqual([corrected]);
    expect(resolveCanonical([corrected, old])).toEqual([corrected]);
  });

  it('resolves conflicting records with one version the same way in any order', () => {
    const first = { id: 'x', version: 1, note: 'a' };
    const second = { id: 'x', version: 1, note: 'b' };
    expect(resolveCanonical([first, second])).toEqual(resolveCanonical([second, first]));
  });
});

describe('demo fixtures', () => {
  const batches = [demoRecords, ...demoUpdates.map((update) => update.records)];

  it('match the schemas exactly', () => {
    for (const batch of batches) {
      for (const match of batch.matches) expect(matchSchema.parse(match)).toEqual(match);
      for (const table of batch.standings) expect(standingsSnapshotSchema.parse(table)).toEqual(table);
      for (const reaction of batch.reactions) expect(reactionStorySchema.parse(reaction)).toEqual(reaction);
    }
  });

  it('contain consistent tables that include the tracked team', () => {
    const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
    for (const { rows } of batches.flatMap((batch) => batch.standings)) {
      expect(rows.some((entry) => entry.teamId === TRACKED_TEAM.id)).toBe(true);
      expect(sum(rows.map((entry) => entry.won))).toBe(sum(rows.map((entry) => entry.lost)));
      expect(sum(rows.map((entry) => entry.goalsFor))).toBe(sum(rows.map((entry) => entry.goalsAgainst)));
    }
  });
});
