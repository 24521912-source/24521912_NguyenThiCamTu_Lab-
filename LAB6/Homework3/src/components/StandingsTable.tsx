import type { StandingsView, TableZone } from '../domain/standings.ts';
import { getTableZone } from '../domain/standings.ts';
import { formatDateTime, ordinal, plural } from '../lib/format.ts';

interface StandingsProps {
  view: StandingsView;
  teamId: string;
  teamName: string;
}

const goalDifferenceFormat = new Intl.NumberFormat('en-GB', { signDisplay: 'exceptZero' });

const COLUMNS = [
  ['P', 'Played'],
  ['W', 'Won'],
  ['D', 'Drawn'],
  ['L', 'Lost'],
  ['GD', 'Goal difference'],
  ['Pts', 'Points'],
] as const;

function describeZone(zone: TableZone, rank: number, teamCount: number): string {
  switch (zone) {
    case 'bottom':
      return 'Bottom of the table';
    case 'second-from-bottom':
      return 'Second from bottom';
    case 'above':
      return `${plural(teamCount - 1 - rank, 'place', 'places')} above second from bottom`;
    case 'not-applicable':
      return 'Only one team in the table';
  }
}

export function describeMovement(view: Extract<StandingsView, { status: 'ranked' }>): string {
  const { movement } = view;
  if (movement.status === 'unavailable') return 'No previous table to compare with.';
  if (movement.places === 0) return `No change from ${ordinal(movement.previousRank)} in the previous table.`;

  const direction = movement.places > 0 ? 'Up' : 'Down';
  const distance = plural(Math.abs(movement.places), 'place', 'places');
  return `${direction} ${distance}, from ${ordinal(movement.previousRank)} in the previous table.`;
}

export function LeaguePosition({ view, teamName }: Omit<StandingsProps, 'teamId'>) {
  return (
    <section className="panel position" aria-labelledby="position-heading">
      <h2 id="position-heading">League position</h2>
      {view.status === 'no-snapshot' && <p>No league table has been published yet.</p>}
      {view.status === 'invalid-ranking' && <p>The latest table has inconsistent ranks, so no position is shown.</p>}
      {view.status === 'team-missing' && <p>{teamName} is not in the latest table.</p>}
      {view.status === 'ranked' && (
        <>
          <p className="position-rank">
            <strong data-testid="rank">{ordinal(view.rank)}</strong> <span>of {view.rows.length}</span>
          </p>
          <p className="zone" data-zone={view.zone}>
            {describeZone(view.zone, view.rank, view.rows.length)}
          </p>
          <p>{describeMovement(view)}</p>
        </>
      )}
    </section>
  );
}

export function StandingsTable({ view, teamId, teamName }: StandingsProps) {
  const rows = 'rows' in view ? view.rows : [];

  return (
    <section className="panel standings" aria-labelledby="standings-heading">
      <h2 id="standings-heading">League table</h2>
      {'takenAt' in view && (
        <p className="muted">
          Table as of <time dateTime={view.takenAt}>{formatDateTime(view.takenAt)}</time>
        </p>
      )}
      {rows.length === 0 ? (
        <p>{view.status === 'invalid-ranking' ? 'The latest table could not be ranked.' : 'No league table yet.'}</p>
      ) : (
        <div className="table-scroll" role="region" aria-labelledby="standings-heading" tabIndex={0}>
          <table>
            <caption className="visually-hidden">League table. {teamName} is marked as the tracked team.</caption>
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Team</th>
                {COLUMNS.map(([short, full]) => (
                  <th key={short} scope="col">
                    <span aria-hidden="true">{short}</span>
                    <span className="visually-hidden">{full}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isTracked = row.teamId === teamId;
                const isSecondFromBottom = getTableZone(row.rank, rows.length) === 'second-from-bottom';
                return (
                  <tr key={row.teamId} className={isTracked ? 'tracked' : undefined}>
                    <td>{row.rank}</td>
                    <th scope="row">
                      {row.teamName}
                      {isTracked && <span className="tag">Tracked team</span>}
                      {isSecondFromBottom && <span className="tag tag-zone">Second from bottom</span>}
                    </th>
                    <td>{row.won + row.drawn + row.lost}</td>
                    <td>{row.won}</td>
                    <td>{row.drawn}</td>
                    <td>{row.lost}</td>
                    <td>{goalDifferenceFormat.format(row.goalsFor - row.goalsAgainst)}</td>
                    <td className="points">{row.points}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
