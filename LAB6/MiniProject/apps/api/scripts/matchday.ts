/**
 * Trusted owner tool: publishes the next demo result to the configured database. Open pages
 * update through the Change Stream of the running API.
 *
 *   npm run matchday -- loss|correction|win
 */
import { demoUpdates } from '@s3t/contracts';

import { connectDatabase, disconnectDatabase } from '../src/database.ts';
import { loadServerConfig } from '../src/env.ts';
import { publishRecords } from '../src/season.ts';

const update = demoUpdates.find(({ id }) => id === process.argv[2]);
if (!update) {
  console.error(`Choose one update: ${demoUpdates.map(({ id }) => id).join(', ')}.`);
  process.exit(1);
}

await connectDatabase(loadServerConfig().MONGODB_URI);
console.log(`${update.label}: ${await publishRecords(update.records)} new records.`);
await disconnectDatabase();
