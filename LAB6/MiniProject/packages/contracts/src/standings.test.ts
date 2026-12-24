import { describe, expect, it } from 'vitest';

import { demoRecords, demoUpdates, TRACKED_TEAM } from './demoSeason.ts';
import type { StandingsRow, StandingsSnapshot } from './football.ts';
import { getStandingsView, getTableZone, rankRows } from './standings.ts';

function row(teamId: string, rank: number | null, change: Partial<StandingsRow> = {}): StandingsRow {
  return {
    teamId,
    teamName: teamId,
    rank,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
    ...change,
  };
}

/** Teams are listed from first to last, with official ranks. */
function table(day: number, teamIds: string[], change: Partial<StandingsSnapshot> = {}): StandingsSnapshot {
  return {
    id: `day-${day}`,
    version: 1,
    takenAt: `2026-12-0${day}T18:00:00Z`,
    isDemo: true,
    rows: teamIds.map((teamId, index) => row(teamId, index + 1)),
    ...change,
  };
}

const view = (...snapshots: StandingsSnapshot[]) => getStandingsView(snapshots, 'us');

describe('rankRows', () => {
  it('uses official ranks even when points disagree', () => {
    const rows = [row('b', 2, { points: 9 }), row('a', 1, { points: 3 })];
    expect(rankRows(rows)?.map((entry) => entry.teamId)).toEqual(['a', 'b']);
  });

  it('applies points, goal difference, goals scored and team ID when no rank is supplied', () => {
    const rows = [
      row('e', null, { points: 3, goalsFor: 1, goalsAgainst: 1 }),
      row('d', null, { points: 3, goalsFor: 1, goalsAgainst: 1 }),
      row('c', null, { points: 3, goalsFor: 2, goalsAgainst: 2 }),
      row('b', null, { points: 3, goalsFor: 2, goalsAgainst: 1 }),
      row('a', null, { points: 4 }),
    ];
    expect(rankRows(rows)?.map((entry) => entry.teamId)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it.each([
    ['duplicate ranks', [row('a', 1), row('b', 1)]],
    ['a gap in ranks', [row('a', 1), row('b', 3)]],
    ['a mix of ranked and unranked teams', [row('a', 1), row('b', null)]],
  ])('rejects %s', (_name, rows) => {
    expect(rankRows(rows)).toBeNull();
  });
});

describe('getTableZone', () => {
  it.each([
    [1, 1, 'not-applicable'],
    [1, 2, 'second-from-bottom'],
    [2, 2, 'bottom'],
    [18, 20, 'above'],
    [19, 20, 'second-from-bottom'],
    [20, 20, 'bottom'],
    [19, 24, 'above'],
  ])('places rank %i of %i as %s', (rank, teamCount, zone) => {
    expect(getTableZone(rank, teamCount)).toBe(zone);
  });
});

describe('getStandingsView', () => {
  it('reports missing snapshots, an empty table, a missing team and untrusted ranks separately', () => {
    expect(view().status).toBe('no-snapshot');
    expect(view(table(1, [])).status).toBe('no-snapshot');
    expect(view(table(1, ['a', 'b'])).status).toBe('team-missing');
    expect(view(table(1, [], { rows: [row('us', 1), row('a', 1)] })).status).toBe('invalid-ranking');
  });

  it.each([
    ['improvement', ['a', 'b', 'us'], ['us', 'a', 'b'], 2],
    ['decline', ['us', 'a', 'b'], ['a', 'us', 'b'], -1],
    ['no change', ['a', 'us', 'b'], ['b', 'us', 'a'], 0],
  ])('reports an %s against the previous snapshot', (_name, before, after, places) => {
    expect(view(table(2, after), table(1, before))).toMatchObject({ movement: { status: 'known', places } });
  });

  it.each([
    ['there is no previous snapshot', []],
    ['the previous snapshot lacks the team', [table(1, ['a', 'b'])]],
    ['the previous ranks are invalid', [table(1, [], { rows: [row('us', 1), row('a', 1)] })]],
  ])('does not invent a movement when %s', (_name, earlier) => {
    expect(view(...earlier, table(2, ['a', 'us']))).toMatchObject({ rank: 2, movement: { status: 'unavailable' } });
  });

  it('enters and leaves second from bottom as snapshots change', () => {
    const snapshots = [table(1, ['us', 'a', 'b'])];
    expect(view(...snapshots)).toMatchObject({ zone: 'above' });
    snapshots.push(table(2, ['a', 'us', 'b']));
    expect(view(...snapshots)).toMatchObject({ zone: 'second-from-bottom' });
    snapshots.push(table(3, ['a', 'b', 'us']));
    expect(view(...snapshots)).toMatchObject({ zone: 'bottom' });
  });

  it('uses a corrected snapshot instead of comparing it with its old version', () => {
    const corrected = table(2, ['us', 'a', 'b'], { version: 2 });
    expect(view(corrected, table(2, ['a', 'b', 'us']), table(1, ['a', 'us', 'b']))).toMatchObject({
      rank: 1,
      movement: { previousRank: 2, places: 1 },
    });
  });

  it('follows the demo season', () => {
    const snapshots = [...demoRecords.standings];
    const demoView = () => getStandingsView(snapshots, TRACKED_TEAM.id);

    expect(demoView()).toMatchObject({ rank: 9, zone: 'second-from-bottom', movement: { places: -1 } });
    expect(
      demoUpdates.map((update) => {
        snapshots.push(...update.records.standings);
        return demoView();
      }),
    ).toMatchObject([
      { rank: 10, zone: 'bottom', movement: { places: -1 } },
      { rank: 9, zone: 'second-from-bottom', movement: { places: 0 } },
      { rank: 7, zone: 'above', movement: { places: 2 } },
    ]);
  });
});
