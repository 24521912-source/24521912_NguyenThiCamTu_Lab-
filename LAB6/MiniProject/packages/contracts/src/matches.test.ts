import { describe, expect, it } from 'vitest';

import { demoRecords, demoUpdates, TRACKED_TEAM } from './demoSeason.ts';
import { calculateLosingStreak, getTeamResults } from './matches.ts';
import type { Match } from './football.ts';

const us = { id: 'us', name: 'Us' };
const them = { id: 'them', name: 'Them' };
const others = { id: 'others', name: 'Others' };

/** A completed home match on the given December day, scored from our side. */
function home(day: number, goalsFor: number, goalsAgainst: number, change: Partial<Match> = {}): Match {
  return {
    id: `day-${day}`,
    version: 1,
    kickoffAt: `2026-12-${String(day).padStart(2, '0')}T15:00:00Z`,
    status: 'completed',
    homeTeam: us,
    awayTeam: them,
    homeScore: goalsFor,
    awayScore: goalsAgainst,
    isDemo: true,
    ...change,
  };
}

function away(day: number, goalsFor: number, goalsAgainst: number): Match {
  return home(day, goalsAgainst, goalsFor, { homeTeam: them, awayTeam: us });
}

const streak = (matches: Match[]) => calculateLosingStreak(getTeamResults(matches, us.id));
const count = (matches: Match[]) => {
  const result = streak(matches);
  return result.status === 'calculated' ? result.count : null;
};

describe('calculateLosingStreak', () => {
  it('reports an explicit empty state without completed matches', () => {
    expect(streak([])).toEqual({ status: 'no-results' });
  });

  it('counts consecutive home and away losses and reports when the run began', () => {
    expect(streak([home(1, 2, 0), home(2, 0, 1), away(3, 1, 3), home(4, 0, 2)])).toEqual({
      status: 'calculated',
      count: 3,
      since: '2026-12-02T15:00:00Z',
    });
  });

  it('counts every match when all are losses', () => {
    expect(count([home(1, 0, 1), away(2, 0, 1)])).toBe(2);
  });

  it.each([
    ['win', away(3, 2, 1)],
    ['draw', away(3, 1, 1)],
  ])('resets to zero after a latest %s', (_name, latest) => {
    expect(streak([home(1, 0, 1), home(2, 0, 1), latest])).toEqual({ status: 'calculated', count: 0, since: null });
  });

  it('does not depend on array order', () => {
    expect(count([home(4, 0, 1), home(1, 0, 1), home(3, 0, 1), home(2, 1, 1)])).toBe(2);
  });

  it('counts a duplicated match once', () => {
    expect(count([home(1, 0, 1), home(1, 0, 1), home(2, 0, 1)])).toBe(2);
  });

  it.each([[false], [true]])('uses a corrected result (correction arrives first: %s)', (correctionFirst) => {
    const original = home(2, 0, 1);
    const corrected = home(2, 1, 1, { version: 2 });
    const pair = correctionFirst ? [corrected, original] : [original, corrected];
    expect(count([home(1, 0, 1), ...pair])).toBe(0);
  });

  it.each(['scheduled', 'in_progress', 'postponed', 'abandoned'] as const)('ignores a later %s match', (status) => {
    expect(count([home(1, 0, 1), home(2, 0, 1), home(3, 5, 0, { status })])).toBe(2);
  });

  it('ignores matches between other teams', () => {
    expect(count([home(1, 0, 1), home(2, 3, 0, { homeTeam: others })])).toBe(1);
  });
});

describe('getTeamResults', () => {
  it('describes an away result from the tracked team perspective', () => {
    expect(getTeamResults([away(3, 1, 3)], us.id)).toEqual([
      {
        matchId: 'day-3',
        kickoffAt: '2026-12-03T15:00:00Z',
        opponent: them,
        venue: 'away',
        goalsFor: 1,
        goalsAgainst: 3,
        outcome: 'loss',
      },
    ]);
  });

  it('orders equal kickoffs the same way for any input order', () => {
    const a = home(1, 0, 1, { id: 'a' });
    const b = home(1, 1, 0, { id: 'b' });
    expect(getTeamResults([a, b], us.id)).toEqual(getTeamResults([b, a], us.id));
  });

  it('orders by time, not by timestamp text', () => {
    const earlier = home(1, 0, 1, { id: 'earlier', kickoffAt: '2026-12-01T15:00:00Z' });
    const later = home(1, 0, 1, { id: 'later', kickoffAt: '2026-12-01T15:00:00.500Z' });
    expect(getTeamResults([earlier, later], us.id)[0]?.matchId).toBe('later');
  });
});

it('follows the demo season: 4 losses, 5 losses, corrected to a draw, then a win', () => {
  const matches = [...demoRecords.matches];
  const demoCount = () => calculateLosingStreak(getTeamResults(matches, TRACKED_TEAM.id));

  expect(demoCount()).toMatchObject({ count: 4 });
  expect(
    demoUpdates.map((update) => {
      matches.push(...update.records.matches);
      return demoCount();
    }),
  ).toMatchObject([{ count: 5 }, { count: 0 }, { count: 0 }]);
});
