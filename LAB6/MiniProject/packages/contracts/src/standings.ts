import { resolveCanonical } from './canonical.ts';
import type { StandingsRow, StandingsSnapshot } from './football.ts';

export type RankedRow = StandingsRow & { rank: number };

export type RankMovement =
  | { status: 'unavailable' }
  | { status: 'known'; previousRank: number; /** Previous rank minus current rank: positive is an improvement. */ places: number };

export type TableZone = 'above' | 'second-from-bottom' | 'bottom' | 'not-applicable';

export type StandingsView =
  | { status: 'no-snapshot' }
  | { status: 'invalid-ranking'; takenAt: string }
  | { status: 'team-missing'; takenAt: string; rows: RankedRow[] }
  | { status: 'ranked'; takenAt: string; rows: RankedRow[]; rank: number; zone: TableZone; movement: RankMovement };

/** Sample ranking rules: points, goal difference, goals scored, then team ID. */
function compareSampleRows(a: StandingsRow, b: StandingsRow): number {
  return (
    b.points - a.points ||
    b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) ||
    b.goalsFor - a.goalsFor ||
    (a.teamId < b.teamId ? -1 : 1)
  );
}

/**
 * Returns rows in table order, or null when the ranks cannot be trusted.
 *
 * Official ranks are used as supplied and must be exactly 1..N. When no row has
 * a rank, the sample rules above apply. A mix of both is rejected.
 */
export function rankRows(rows: readonly StandingsRow[]): RankedRow[] | null {
  if (rows.every((row) => row.rank === null)) {
    return [...rows].sort(compareSampleRows).map((row, index) => ({ ...row, rank: index + 1 }));
  }

  const ranked = rows
    .filter((row): row is RankedRow => row.rank !== null)
    .sort((a, b) => a.rank - b.rank);
  const isComplete = ranked.length === rows.length && ranked.every((row, index) => row.rank === index + 1);
  return isComplete ? ranked : null;
}

export function getTableZone(rank: number, teamCount: number): TableZone {
  if (teamCount < 2) return 'not-applicable';
  if (rank === teamCount) return 'bottom';
  return rank === teamCount - 1 ? 'second-from-bottom' : 'above';
}

/** Describes the newest snapshot and compares it with the one directly before it. */
export function getStandingsView(snapshots: readonly StandingsSnapshot[], teamId: string): StandingsView {
  const [latest, previous] = resolveCanonical(snapshots).sort(
    (a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt) || (a.id < b.id ? 1 : -1),
  );
  if (!latest || latest.rows.length === 0) return { status: 'no-snapshot' };

  const { takenAt } = latest;
  const rows = rankRows(latest.rows);
  if (!rows) return { status: 'invalid-ranking', takenAt };

  const rank = rows.find((row) => row.teamId === teamId)?.rank;
  if (rank === undefined) return { status: 'team-missing', takenAt, rows };

  const previousRank = previous && rankRows(previous.rows)?.find((row) => row.teamId === teamId)?.rank;
  return {
    status: 'ranked',
    takenAt,
    rows,
    rank,
    zone: getTableZone(rank, rows.length),
    movement:
      previousRank === undefined
        ? { status: 'unavailable' }
        : { status: 'known', previousRank, places: previousRank - rank },
  };
}
