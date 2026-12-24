/**
 * Trusted owner tool: adds the demo content to the configured database.
 * Records that already exist are left as they are, so it can run again safely.
 */
import { connectDatabase, disconnectDatabase } from '../src/database.ts';
import { loadServerConfig } from '../src/env.ts';
import { seedDemoContent } from './seedDemoContent.ts';

await connectDatabase(loadServerConfig().MONGODB_URI);
console.log(`Added ${await seedDemoContent()} demo records.`);
await disconnectDatabase();
