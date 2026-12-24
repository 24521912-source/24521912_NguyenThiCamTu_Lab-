import { getTableZone, TRACKED_TEAM } from '@s3t/contracts';
import type { RankMovement, StandingsView, TableZone } from '@s3t/contracts';

import { formatDateTime, ordinal, plural } from '../lib/format.ts';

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

function describeMovement(movement: RankMovement): string {
  if (movement.status === 'unavailable') return 'No previous table to compare with.';
  const { places, previousRank } = movement;
  if (places === 0) return `No change from ${ordinal(previousRank)} in the previous table.`;
  const distance = plural(Math.abs(places), 'place', 'places');
  return `${places > 0 ? '▲ Up' : '▼ Down'} ${distance}, from ${ordinal(previousRank)} in the previous table.`;
}

export function LeaguePosition({ view }: { view: StandingsView }) {
  return (
    <section className="panel" aria-labelledby="position-title">
      <h2 id="position-title">League position</h2>
      {view.status === 'no-snapshot' && <p>No league table has been published yet.</p>}
      {view.status === 'invalid-ranking' && <p>The latest table has inconsistent ranks, so no position is shown.</p>}
      {view.status === 'team-missing' && <p>{TRACKED_TEAM.name} is not in the latest table.</p>}
      {view.status === 'ranked' && (
        <>
          <p>
            <strong className="big-number" data-testid="rank">
              {ordinal(view.rank)}
            </strong>{' '}
            of {view.rows.length}
          </p>
          <p>
            <strong>{describeZone(view.zone, view.rank, view.rows.length)}</strong>
          </p>
          <p>{describeMovement(view.movement)}</p>
        </>
      )}
    </section>
  );
}

export function StandingsTable({ view }: { view: StandingsView }) {
  const rows = 'rows' in view ? view.rows : [];

  return (
    <section className="panel" aria-labelledby="table-title">
      <h2 id="table-title">League table</h2>
      {'takenAt' in view && (
        <p className="hint">
          Table as of <time dateTime={view.takenAt}>{formatDateTime(view.takenAt)}</time>
        </p>
      )}
      {rows.length === 0 ? (
        <p>{view.status === 'invalid-ranking' ? 'The latest table could not be ranked.' : 'No league table yet.'}</p>
      ) : (
        <div className="table-scroll" role="region" aria-label="Table rows, scrollable" tabIndex={0}>
          <table>
            <caption className="visually-hidden">League table. {TRACKED_TEAM.name} is marked as the tracked team.</caption>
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
              {rows.map(({ teamId, teamName, rank, won, drawn, lost, goalsFor, goalsAgainst, points }) => (
                <tr key={teamId} className={teamId === TRACKED_TEAM.id ? 'tracked' : undefined}>
                  <td>{rank}</td>
                  <th scope="row">
                    {teamName}
                    {teamId === TRACKED_TEAM.id && <span className="tag">Tracked team</span>}
                    {getTableZone(rank, rows.length) === 'second-from-bottom' && <span className="tag">Second from bottom</span>}
                  </th>
                  <td>{won + drawn + lost}</td>
                  <td>{won}</td>
                  <td>{drawn}</td>
                  <td>{lost}</td>
                  <td>{goalDifferenceFormat.format(goalsFor - goalsAgainst)}</td>
                  <td>{points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
