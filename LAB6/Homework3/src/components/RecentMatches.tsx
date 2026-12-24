import type { Outcome, TeamResult } from '../domain/matches.ts';
import { formatDate } from '../lib/format.ts';

interface RecentMatchesProps {
  /** Newest first. */
  results: readonly TeamResult[];
}

const VISIBLE_MATCHES = 6;
const OUTCOME_LABELS: Record<Outcome, string> = { win: 'Won', draw: 'Drew', loss: 'Lost' };

export function describeResult(result: TeamResult): string {
  return `${OUTCOME_LABELS[result.outcome]} ${result.goalsFor}–${result.goalsAgainst} v ${result.opponent.name} (${result.venue})`;
}

export function RecentMatches({ results }: RecentMatchesProps) {
  return (
    <section className="panel" aria-labelledby="matches-heading">
      <h2 id="matches-heading">Recent matches</h2>
      {results.length === 0 ? (
        <p>No completed matches yet.</p>
      ) : (
        <ul className="matches">
          {results.slice(0, VISIBLE_MATCHES).map((result) => (
            <li key={result.matchId}>
              <time dateTime={result.kickoffAt}>{formatDate(result.kickoffAt)}</time>
              <span className={`outcome outcome-${result.outcome}`}>{OUTCOME_LABELS[result.outcome]}</span>
              <span className="score">
                {result.goalsFor}–{result.goalsAgainst}
              </span>
              <span>
                {result.opponent.name} <span className="muted">({result.venue})</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
