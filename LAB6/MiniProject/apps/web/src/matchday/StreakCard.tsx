import type { LosingStreak, Streak, TeamResult } from '@s3t/contracts';

import { formatDate } from '../lib/format.ts';

const FORM_LENGTH = 6;
const HISTORY_LENGTH = 10;

interface StreakCardProps {
  streak: LosingStreak;
  /** Newest first. */
  results: readonly TeamResult[];
  /** Newest first. */
  history: readonly Streak[];
}

export function StreakCard({ streak, results, history }: StreakCardProps) {
  if (streak.status === 'no-results') {
    return (
      <section className="panel" aria-labelledby="streak-title">
        <h2 id="streak-title">Current losing streak</h2>
        <p>No completed matches yet, so there is no streak to count.</p>
      </section>
    );
  }

  return (
    <section className="panel" aria-labelledby="streak-title">
      <h2 id="streak-title">Current losing streak</h2>
      <p role="status">
        <strong className="big-number big-number--streak" data-testid="streak-count">
          {streak.count}
        </strong>{' '}
        {streak.count === 1 ? 'loss in a row' : 'losses in a row'}
      </p>
      <p>
        {streak.since
          ? `Every completed match lost since ${formatDate(streak.since)}.`
          : 'The most recent completed match was not a loss.'}
      </p>
      <h3 id="form-title">Form, oldest to newest</h3>
      <ol className="chips" aria-labelledby="form-title">
        {results
          .slice(0, FORM_LENGTH)
          .reverse()
          .map(({ matchId, outcome }) => (
            <li key={matchId} className={`outcome outcome--${outcome}`}>
              <span aria-hidden="true">{outcome.charAt(0).toUpperCase()}</span>
              <span className="visually-hidden">{outcome}</span>
            </li>
          ))}
      </ol>
      {history.length > 0 && (
        <>
          <h3 id="history-title">Recorded streak values, oldest to newest</h3>
          <ol className="chips" aria-labelledby="history-title" aria-describedby="history-hint">
            {history
              .slice(0, HISTORY_LENGTH)
              .reverse()
              .map(({ id, count }) => (
                <li key={id} className="outcome">
                  {count}
                </li>
              ))}
          </ol>
          <p id="history-hint" className="hint">
            The server records a value when a result changes the streak. A corrected result adds a new value.
          </p>
        </>
      )}
    </section>
  );
}
