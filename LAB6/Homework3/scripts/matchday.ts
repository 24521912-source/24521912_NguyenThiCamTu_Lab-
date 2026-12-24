/**
 * Owner-only tool that publishes the sample season to Firestore.
 *
 *   npm run matchday -- seed                     write the starting records
 *   npm run matchday -- loss|correction|win      publish one update
 *   npm run matchday -- burst 50                 rapid updates, emulator only
 *   npm run matchday -- reset                    delete the records, then seed
 *
 * It uses the emulator unless --live is given. --live needs FIREBASE_PROJECT_ID
 * and GOOGLE_APPLICATION_CREDENTIALS, which must stay on the owner's machine.
 */
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { demoRecords, demoUpdates } from '../src/data/demoFixtures.ts';
import type { Match, ReactionStory } from '../src/domain/schemas.ts';
import { clearRecords, publishRecords } from './trackerAdmin.ts';

const EMULATOR_HOST = '127.0.0.1:8085';
const MAX_BURST = 200;

const args = process.argv.slice(2);
const isLive = args.includes('--live');
const [command = '', countArgument = '50'] = args.filter((argument) => argument !== '--live');

function connect() {
  if (!isLive) {
    process.env.FIRESTORE_EMULATOR_HOST ??= EMULATOR_HOST;
    return getFirestore(initializeApp({ projectId: 'demo-man-dan-fc' }));
  }
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId || !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    throw new Error('--live needs FIREBASE_PROJECT_ID and GOOGLE_APPLICATION_CREDENTIALS.');
  }
  // An inherited emulator address would silently redirect a live command.
  delete process.env.FIRESTORE_EMULATOR_HOST;
  return getFirestore(initializeApp({ projectId, credential: applicationDefault() }));
}

/** One unfinished match changes score while stories arrive. The streak must not move. */
async function burst(db: ReturnType<typeof connect>, count: number) {
  if (isLive) throw new Error('burst runs only against the emulator.');
  if (!Number.isInteger(count) || count < 1 || count > MAX_BURST) {
    throw new Error(`burst needs a whole number from 1 to ${MAX_BURST}.`);
  }
  const base = demoRecords.matches.find((match) => match.id === 'round-12');
  if (!base) throw new Error('The sample season has no round 12.');

  let written = 0;
  for (let step = 1; step <= count; step += 1) {
    const match: Match = {
      ...base,
      id: 'burst-match',
      version: step,
      kickoffAt: '2026-12-27T15:00:00Z',
      status: 'in_progress',
      homeScore: 0,
      awayScore: Math.floor(step / 10),
    };
    const story: ReactionStory = {
      id: `burst-story-${step}`,
      version: 1,
      matchId: base.id,
      authorLabel: 'Load test',
      text: `Burst message ${step}`,
      createdAt: new Date(Date.UTC(2026, 11, 6, 18, 0, step)).toISOString(),
      isSample: true,
    };
    written += await publishRecords(db, { matches: [match], reactions: [story] });
  }
  return written;
}

async function run(): Promise<number> {
  const update = demoUpdates.find((entry) => entry.id === command);
  if (!update && !['seed', 'reset', 'burst'].includes(command)) {
    throw new Error(`Unknown command "${command}". Use seed, reset, burst, ${demoUpdates.map((u) => u.id).join(', ')}.`);
  }

  const db = connect();
  if (update) return publishRecords(db, update.records);
  if (command === 'burst') return burst(db, Number(countArgument));
  if (command === 'reset') await clearRecords(db);
  return publishRecords(db, demoRecords);
}

try {
  const written = await run();
  console.log(`${command}: ${written} records written to ${isLive ? 'the live project' : 'the emulator'}.`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
