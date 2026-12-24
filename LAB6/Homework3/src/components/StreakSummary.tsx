import type { LosingStreak, TeamResult } from '../domain/matches.ts';
import { formatDate } from '../lib/format.ts';

interface StreakSummaryProps {
  streak: LosingStreak;
  /** Newest first. */
  results: readonly TeamResult[];
}

const FORM_LENGTH = 6;

export function StreakSummary({ streak, results }: StreakSummaryProps) {
  if (streak.status === 'no-results') {
    return (
      <section className="panel streak" aria-labelledby="streak-heading">
        <h2 id="streak-heading">Current losing streak</h2>
        <p>No completed matches yet, so there is no streak to count.</p>
      </section>
    );
  }

  const form = results.slice(0, FORM_LENGTH).reverse();

  return (
    <section className="panel streak" aria-labelledby="streak-heading">
      <h2 id="streak-heading">Current losing streak</h2>
      <p className="streak-count">
        <strong data-testid="streak-count">{streak.count}</strong>{' '}
        <span>{streak.count === 1 ? 'loss in a row' : 'losses in a row'}</span>
      </p>
      <p>
        {streak.since
          ? `Every completed match lost since ${formatDate(streak.since)}.`
          : 'The most recent completed match was not a loss.'}
      </p>
      <h3 id="form-heading">Form, oldest to newest</h3>
      <ol className="form" aria-labelledby="form-heading">
        {form.map((result) => (
          <li key={result.matchId} className={`outcome outcome-${result.outcome}`}>
            <span aria-hidden="true">{result.outcome.charAt(0).toUpperCase()}</span>
            <span className="visually-hidden">{result.outcome}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
