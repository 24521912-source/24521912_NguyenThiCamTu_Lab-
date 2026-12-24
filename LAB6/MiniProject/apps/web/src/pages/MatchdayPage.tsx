import { calculateLosingStreak, getStandingsView, getTeamResults, TRACKED_TEAM } from '@s3t/contracts';

import { Page } from '../components/Page.tsx';
import { Reactions } from '../matchday/Reactions.tsx';
import { Results } from '../matchday/Results.tsx';
import { LeaguePosition, StandingsTable } from '../matchday/Standings.tsx';
import { StreakCard } from '../matchday/StreakCard.tsx';
import { useLiveData, useLiveStatus } from '../state/LiveProvider.tsx';

export function MatchdayPage() {
  const { matches, standings, streaks } = useLiveData();
  const { hasLoaded, error } = useLiveStatus();
  const results = getTeamResults(matches, TRACKED_TEAM.id);
  const view = getStandingsView(standings, TRACKED_TEAM.id);
  const isDemo = [...matches, ...standings].some((record) => record.isDemo);

  return (
    <Page title={TRACKED_TEAM.name} intro="Results, the league table and what the fans say about them.">
      {!hasLoaded && error && <p>Results will appear here once the data has loaded.</p>}
      {hasLoaded && (
        <>
          {isDemo && <p className="notice">Demo season. The club, its opponents, the results and the table are invented.</p>}
          <div className="columns">
            <div className="stack">
              <StreakCard
                streak={calculateLosingStreak(results)}
                results={results}
                history={streaks.filter((streak) => streak.teamId === TRACKED_TEAM.id)}
              />
              <LeaguePosition view={view} />
              <StandingsTable view={view} />
              <Results results={results} />
            </div>
            <Reactions results={results} />
          </div>
        </>
      )}
    </Page>
  );
}
