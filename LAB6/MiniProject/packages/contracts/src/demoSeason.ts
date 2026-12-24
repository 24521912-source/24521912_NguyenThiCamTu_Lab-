/**
 * Synthetic sample data. Man Dan FC, its opponents, all scores and all fan
 * stories are invented. The scores and tables describe one consistent season.
 */
import type { Match, Reaction, StandingsRow, StandingsSnapshot, Team } from './football.ts';

const TEAMS = {
  'man-dan-fc': 'Man Dan FC',
  'ashford-rovers': 'Ashford Rovers',
  'briarwood-town': 'Briarwood Town',
  'caldon-athletic': 'Caldon Athletic',
  'dunmere-united': 'Dunmere United',
  'eastvale-city': 'Eastvale City',
  'fenwick-albion': 'Fenwick Albion',
  'greyport-fc': 'Greyport FC',
  'harrow-vale': 'Harrow Vale',
  'ironbridge-fc': 'Ironbridge FC',
} as const;

type TeamId = keyof typeof TEAMS;

const team = (id: TeamId): Team => ({ id, name: TEAMS[id] });

export const TRACKED_TEAM = team('man-dan-fc');

export interface TrackerRecords {
  matches: Match[];
  standings: StandingsSnapshot[];
  reactions: Reaction[];
}

function completed(
  round: number,
  date: string,
  home: TeamId,
  homeScore: number,
  awayScore: number,
  away: TeamId,
  version = 1,
): Match {
  return {
    id: `round-${round}`,
    version,
    kickoffAt: `${date}T15:00:00Z`,
    status: 'completed',
    homeTeam: team(home),
    awayTeam: team(away),
    homeScore,
    awayScore,
    isDemo: true,
  };
}

function scheduled(round: number, date: string, home: TeamId, away: TeamId): Match {
  return { ...completed(round, date, home, 0, 0, away), status: 'scheduled', homeScore: null, awayScore: null };
}

/** Ranks stay null, so the app applies its documented sample ranking rules. */
function row(
  teamId: TeamId,
  won: number,
  drawn: number,
  lost: number,
  goalsFor: number,
  goalsAgainst: number,
): StandingsRow {
  return {
    teamId,
    teamName: TEAMS[teamId],
    rank: null,
    won,
    drawn,
    lost,
    goalsFor,
    goalsAgainst,
    points: won * 3 + drawn,
  };
}

function snapshot(round: number, date: string, rows: StandingsRow[], version = 1): StandingsSnapshot {
  return { id: `after-round-${round}`, version, takenAt: `${date}T18:00:00Z`, isDemo: true, rows };
}

function story(id: string, round: number, createdAt: string, authorName: string, text: string): Reaction {
  return { id, version: 1, matchId: `round-${round}`, authorName, text, createdAt, isDemo: true };
}

/** Four straight losses, second from bottom, down one place since round 11. */
export const demoRecords: TrackerRecords = {
  matches: [
    completed(7, '2026-11-01', 'caldon-athletic', 0, 1, 'man-dan-fc'),
    completed(8, '2026-11-08', 'man-dan-fc', 0, 0, 'briarwood-town'),
    completed(9, '2026-11-15', 'ashford-rovers', 1, 0, 'man-dan-fc'),
    completed(10, '2026-11-22', 'man-dan-fc', 0, 2, 'ironbridge-fc'),
    completed(11, '2026-11-29', 'harrow-vale', 1, 0, 'man-dan-fc'),
    completed(12, '2026-12-06', 'man-dan-fc', 0, 1, 'greyport-fc'),
    scheduled(13, '2026-12-13', 'fenwick-albion', 'man-dan-fc'),
    scheduled(14, '2026-12-20', 'man-dan-fc', 'eastvale-city'),
  ],
  standings: [
    snapshot(11, '2026-11-29', [
      row('dunmere-united', 6, 3, 2, 19, 9),
      row('harrow-vale', 7, 0, 4, 14, 14),
      row('ironbridge-fc', 6, 1, 4, 11, 11),
      row('fenwick-albion', 4, 5, 2, 19, 11),
      row('greyport-fc', 5, 1, 5, 18, 18),
      row('eastvale-city', 4, 2, 5, 15, 18),
      row('ashford-rovers', 4, 1, 6, 13, 18),
      row('man-dan-fc', 3, 3, 5, 7, 10),
      row('briarwood-town', 3, 2, 6, 13, 16),
      row('caldon-athletic', 3, 2, 6, 4, 8),
    ]),
    snapshot(12, '2026-12-06', [
      row('dunmere-united', 7, 3, 2, 20, 9),
      row('ironbridge-fc', 7, 1, 4, 15, 12),
      row('harrow-vale', 7, 0, 5, 14, 16),
      row('fenwick-albion', 5, 5, 2, 21, 11),
      row('greyport-fc', 6, 1, 5, 19, 18),
      row('caldon-athletic', 4, 2, 6, 5, 8),
      row('eastvale-city', 4, 2, 6, 16, 22),
      row('ashford-rovers', 4, 1, 7, 13, 19),
      row('man-dan-fc', 3, 3, 6, 7, 11),
      row('briarwood-town', 3, 2, 7, 13, 17),
    ]),
  ],
  reactions: [
    story('story-1', 11, '2026-11-29T17:20:00Z', 'Away end regular', 'Ninety minutes, one shot, and it was a clearance.'),
    story('story-2', 12, '2026-12-06T17:05:00Z', 'Season ticket holder', 'Four in a row. I have started clapping throw-ins.'),
    story('story-3', 12, '2026-12-06T17:40:00Z', 'North stand choir', 'We sang to the end. Someone had to finish something.'),
  ],
};

export interface DemoUpdate {
  id: string;
  label: string;
  records: TrackerRecords;
}

/** Applied in order, on top of `demoRecords`. */
export const demoUpdates: DemoUpdate[] = [
  {
    id: 'loss',
    label: 'Round 13: Fenwick Albion 2–0 Man Dan FC',
    records: {
      matches: [completed(13, '2026-12-13', 'fenwick-albion', 2, 0, 'man-dan-fc', 2)],
      standings: [
        snapshot(13, '2026-12-13', [
          row('dunmere-united', 7, 3, 3, 20, 11),
          row('harrow-vale', 8, 0, 5, 16, 16),
          row('fenwick-albion', 6, 5, 2, 23, 11),
          row('greyport-fc', 7, 1, 5, 23, 18),
          row('ironbridge-fc', 7, 1, 5, 16, 15),
          row('caldon-athletic', 5, 2, 6, 8, 9),
          row('ashford-rovers', 4, 2, 7, 14, 20),
          row('eastvale-city', 4, 2, 7, 16, 26),
          row('briarwood-town', 3, 3, 7, 14, 18),
          row('man-dan-fc', 3, 3, 7, 7, 13),
        ]),
      ],
      reactions: [
        story('story-4', 13, '2026-12-13T17:10:00Z', 'Coach three', 'Five. The driver has stopped asking us the score.'),
      ],
    },
  },
  {
    id: 'correction',
    label: 'Round 13 corrected to Fenwick Albion 0–0 Man Dan FC',
    records: {
      matches: [completed(13, '2026-12-13', 'fenwick-albion', 0, 0, 'man-dan-fc', 3)],
      standings: [
        snapshot(
          13,
          '2026-12-13',
          [
            row('dunmere-united', 7, 3, 3, 20, 11),
            row('harrow-vale', 8, 0, 5, 16, 16),
            row('greyport-fc', 7, 1, 5, 23, 18),
            row('ironbridge-fc', 7, 1, 5, 16, 15),
            row('fenwick-albion', 5, 6, 2, 21, 11),
            row('caldon-athletic', 5, 2, 6, 8, 9),
            row('ashford-rovers', 4, 2, 7, 14, 20),
            row('eastvale-city', 4, 2, 7, 16, 26),
            row('man-dan-fc', 3, 4, 6, 7, 11),
            row('briarwood-town', 3, 3, 7, 14, 18),
          ],
          2,
        ),
      ],
      reactions: [
        story('story-5', 13, '2026-12-13T19:30:00Z', 'Radio caller', 'Both goals ruled out. Best result of the winter.'),
      ],
    },
  },
  {
    id: 'win',
    label: 'Round 14: Man Dan FC 1–0 Eastvale City',
    records: {
      matches: [completed(14, '2026-12-20', 'man-dan-fc', 1, 0, 'eastvale-city', 2)],
      standings: [
        snapshot(14, '2026-12-20', [
          row('harrow-vale', 8, 1, 5, 17, 17),
          row('fenwick-albion', 6, 6, 2, 23, 11),
          row('dunmere-united', 7, 3, 4, 20, 13),
          row('ironbridge-fc', 7, 2, 5, 17, 16),
          row('greyport-fc', 7, 1, 6, 23, 19),
          row('caldon-athletic', 6, 2, 6, 9, 9),
          row('man-dan-fc', 4, 4, 6, 8, 11),
          row('ashford-rovers', 4, 3, 7, 15, 21),
          row('eastvale-city', 4, 2, 8, 16, 27),
          row('briarwood-town', 3, 4, 7, 15, 19),
        ]),
      ],
      reactions: [
        story('story-6', 14, '2026-12-20T17:00:00Z', 'Season ticket holder', 'A win. I did not know what to do with my arms.'),
      ],
    },
  },
];
