/**
 * Trusted owner tool: adds the demo content to the configured database.
 * Records that already exist are left as they are, so it can run again safely.
 */
import { demoRecords } from '@s3t/contracts';

import { connectDatabase, disconnectDatabase } from '../src/database.ts';
import { loadServerConfig } from '../src/env.ts';
import { publishRecords } from '../src/season.ts';
import { seedDemoContent } from './seedDemoContent.ts';

await connectDatabase(loadServerConfig().MONGODB_URI);
console.log(`Added ${(await seedDemoContent()) + (await publishRecords(demoRecords))} demo records.`);
await disconnectDatabase();
