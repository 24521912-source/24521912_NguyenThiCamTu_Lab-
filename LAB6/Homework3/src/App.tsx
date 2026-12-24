import { DataStatus } from './components/DataStatus.tsx';
import { ReactionStories } from './components/ReactionStories.tsx';
import { RecentMatches } from './components/RecentMatches.tsx';
import { LeaguePosition, StandingsTable } from './components/StandingsTable.tsx';
import { StreakSummary } from './components/StreakSummary.tsx';
import { demoRecords, TRACKED_TEAM, type TrackerRecords } from './data/demoFixtures.ts';
import { calculateLosingStreak, getTeamResults } from './domain/matches.ts';
import { getStandingsView } from './domain/standings.ts';

export function Dashboard({ records }: { records: TrackerRecords }) {
  const results = getTeamResults(records.matches, TRACKED_TEAM.id);
  const streak = calculateLosingStreak(results);
  const standings = getStandingsView(records.standings, TRACKED_TEAM.id);

  return (
    <div className="dashboard">
      <StreakSummary streak={streak} results={results} />
      <LeaguePosition view={standings} teamName={TRACKED_TEAM.name} />
      <StandingsTable view={standings} teamId={TRACKED_TEAM.id} teamName={TRACKED_TEAM.name} />
      <RecentMatches results={results} />
      <ReactionStories stories={records.reactions} results={results} />
    </div>
  );
}

export function App() {
  return (
    <>
      <header>
        <h1>Man Dan FC Streak Tracker</h1>
        <p>Sample data: the club, its opponents, every score and every fan story are invented.</p>
      </header>
      <main>
        <DataStatus status="connected" isLive={false} rejectedCount={0} />
        <Dashboard records={demoRecords} />
      </main>
    </>
  );
}
