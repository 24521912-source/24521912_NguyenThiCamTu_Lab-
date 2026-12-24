import { useMemo } from 'react';

import { DataStatus } from './components/DataStatus.tsx';
import { DemoControls } from './components/DemoControls.tsx';
import { ReactionStories } from './components/ReactionStories.tsx';
import { RecentMatches } from './components/RecentMatches.tsx';
import { LeaguePosition, StandingsTable } from './components/StandingsTable.tsx';
import { StreakSummary } from './components/StreakSummary.tsx';
import { TRACKED_TEAM } from './data/demoFixtures.ts';
import type { TrackerSource } from './data/realtimeRepository.ts';
import { calculateLosingStreak, getTeamResults, type LosingStreak } from './domain/matches.ts';
import { getStandingsView, type StandingsView } from './domain/standings.ts';
import { useTrackerData } from './hooks/useTrackerData.ts';
import { ordinal } from './lib/format.ts';

/** Announced to screen readers. The text changes only when a headline figure changes. */
function summarize(streak: LosingStreak, standings: StandingsView): string {
  const parts = [];
  if (streak.status === 'calculated') parts.push(`Losing streak: ${streak.count}.`);
  if (standings.status === 'ranked') {
    parts.push(`League position: ${ordinal(standings.rank)} of ${standings.rows.length}.`);
  }
  return parts.join(' ');
}

export function App({ source }: { source: TrackerSource }) {
  const { records, status, hasLoaded, retry } = useTrackerData(source);
  const { matches, standings: snapshots, reactions, rejected } = records;

  const results = useMemo(() => getTeamResults(matches, TRACKED_TEAM.id), [matches]);
  const standings = useMemo(() => getStandingsView(snapshots, TRACKED_TEAM.id), [snapshots]);
  const streak = calculateLosingStreak(results);

  return (
    <>
      <header>
        <h1>Man Dan FC Streak Tracker</h1>
        <p>Sample data: the club, its opponents, every score and every fan story are invented.</p>
      </header>
      <main>
        <DataStatus
          status={status}
          kind={source.kind}
          hasLoaded={hasLoaded}
          rejectedCount={rejected.length}
          onRetry={retry}
        />
        <p role="status" className="visually-hidden" data-testid="summary">
          {hasLoaded && summarize(streak, standings)}
        </p>
        {source.playDemoUpdate && <DemoControls onPlay={source.playDemoUpdate} />}
        {hasLoaded && (
          <div className="dashboard">
            <StreakSummary streak={streak} results={results} />
            <LeaguePosition view={standings} teamName={TRACKED_TEAM.name} />
            <StandingsTable view={standings} teamId={TRACKED_TEAM.id} teamName={TRACKED_TEAM.name} />
            <RecentMatches results={results} />
            <ReactionStories stories={reactions} results={results} />
          </div>
        )}
      </main>
    </>
  );
}
