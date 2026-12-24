import type { Outcome, TeamResult } from '@s3t/contracts';

import { formatDate } from '../lib/format.ts';

const VISIBLE_RESULTS = 6;
const OUTCOME_LABELS: Record<Outcome, string> = { win: 'Won', draw: 'Drew', loss: 'Lost' };

export const describeResult = ({ outcome, goalsFor, goalsAgainst, opponent, venue }: TeamResult) =>
  `${OUTCOME_LABELS[outcome]} ${goalsFor}–${goalsAgainst} v ${opponent.name} (${venue})`;

export function Results({ results }: { results: readonly TeamResult[] }) {
  return (
    <section className="panel" aria-labelledby="results-title">
      <h2 id="results-title">Recent results</h2>
      {results.length === 0 && <p>No completed matches yet.</p>}
      <ul className="results">
        {results.slice(0, VISIBLE_RESULTS).map(({ matchId, kickoffAt, outcome, goalsFor, goalsAgainst, opponent, venue }) => (
          <li key={matchId}>
            <time dateTime={kickoffAt}>{formatDate(kickoffAt)}</time>
            <span className={`outcome outcome--${outcome}`}>{OUTCOME_LABELS[outcome]}</span>
            <strong>
              {goalsFor}–{goalsAgainst}
            </strong>
            <span>
              {opponent.name} <span className="muted">({venue})</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
