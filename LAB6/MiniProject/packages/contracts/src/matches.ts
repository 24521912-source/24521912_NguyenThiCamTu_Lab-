import { resolveCanonical } from './canonical.ts';
import type { Match, Team } from './football.ts';

export type Outcome = 'win' | 'draw' | 'loss';

export interface TeamResult {
  matchId: string;
  kickoffAt: string;
  opponent: Team;
  venue: 'home' | 'away';
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
}

export type LosingStreak =
  | { status: 'no-results' }
  | { status: 'calculated'; count: number; /** Kickoff of the first loss in the run. */ since: string | null };

function toTeamResult(match: Match, teamId: string): TeamResult | null {
  const { homeTeam, awayTeam, homeScore, awayScore } = match;
  if (match.status !== 'completed' || homeScore === null || awayScore === null) return null;

  const isHome = homeTeam.id === teamId;
  if (!isHome && awayTeam.id !== teamId) return null;

  const goalsFor = isHome ? homeScore : awayScore;
  const goalsAgainst = isHome ? awayScore : homeScore;

  return {
    matchId: match.id,
    kickoffAt: match.kickoffAt,
    opponent: isHome ? awayTeam : homeTeam,
    venue: isHome ? 'home' : 'away',
    goalsFor,
    goalsAgainst,
    outcome: goalsFor > goalsAgainst ? 'win' : goalsFor < goalsAgainst ? 'loss' : 'draw',
  };
}

/** Completed results of one team, newest first. The match ID breaks kickoff ties. */
export function getTeamResults(matches: readonly Match[], teamId: string): TeamResult[] {
  return resolveCanonical(matches)
    .map((match) => toTeamResult(match, teamId))
    .filter((result) => result !== null)
    .sort((a, b) => Date.parse(b.kickoffAt) - Date.parse(a.kickoffAt) || (a.matchId < b.matchId ? 1 : -1));
}

/** Consecutive losses ending at the most recent completed match. Expects newest first. */
export function calculateLosingStreak(results: readonly TeamResult[]): LosingStreak {
  if (results.length === 0) return { status: 'no-results' };

  const firstNonLoss = results.findIndex((result) => result.outcome !== 'loss');
  const count = firstNonLoss === -1 ? results.length : firstNonLoss;
  return { status: 'calculated', count, since: results[count - 1]?.kickoffAt ?? null };
}
