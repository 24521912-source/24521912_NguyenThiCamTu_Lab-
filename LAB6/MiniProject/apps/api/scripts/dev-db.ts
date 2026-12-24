/**
 * Local MongoDB for development without Docker. Change Streams and transactions need a
 * replica set, so this starts a one-member set that keeps its data in .data/.
 */
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { MongoMemoryReplSet } from 'mongodb-memory-server';

const dbPath = fileURLToPath(new URL('../.data/db', import.meta.url));
mkdirSync(dbPath, { recursive: true });

const replicaSet = await MongoMemoryReplSet.create({
  replSet: { name: 'rs0', storageEngine: 'wiredTiger' },
  instanceOpts: [{ port: 27021, dbPath }],
});
console.log(`MongoDB replica set ready: ${replicaSet.getUri('s3t_pulse')}`);

const stop = () => void replicaSet.stop({ doCleanup: false }).then(() => process.exit(0));
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
