/**
 * Runs both databases without Docker until Ctrl+C. PostgreSQL uses the installed binaries,
 * MongoDB the binary that mongodb-memory-server downloads. The data stays in .data/, and
 * servers that already run on this machine are not touched.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { MongoMemoryReplSet } from 'mongodb-memory-server';

const owner = new URL(process.env.MIGRATION_DATABASE_URL ?? '');
const mongo = new URL(process.env.MONGODB_URI ?? '');
const password = decodeURIComponent(owner.password);
const pgData = resolve('.data/postgres');
const mongoData = resolve('.data/mongodb');

const run = (tool: string, ...args: string[]) =>
  execFileSync(join(process.env.POSTGRES_BIN ?? '', tool), args, {
    // pg_ctl hands its output streams to the server, so waiting for them would never end.
    stdio: 'ignore',
    env: { ...process.env, PGPASSWORD: password },
  });

mkdirSync(mongoData, { recursive: true });
if (!existsSync(pgData)) {
  const passwordFile = resolve('.data/password.tmp');
  writeFileSync(passwordFile, password);
  try {
    run('initdb', '-D', pgData, '-U', owner.username, '-A', 'scram-sha-256', '-E', 'UTF8', '--no-locale', `--pwfile=${passwordFile}`);
  } finally {
    rmSync(passwordFile);
  }
}

try {
  run('pg_ctl', 'status', '-D', pgData);
} catch {
  // It does not run yet. After a crash of this script it may still do.
  const log = resolve('.data/postgres.log');
  run('pg_ctl', 'start', '-w', '-D', pgData, '-l', log, '-o', `-p ${owner.port} -h ${owner.hostname}`);
}
const database = owner.pathname.slice(1);
try {
  run('createdb', '-h', owner.hostname, '-p', owner.port, '-U', owner.username, database);
} catch {
  // It exists since the first run. "npm run check:services" reports any other problem.
}

const replicaSet = await MongoMemoryReplSet.create({
  replSet: { name: mongo.searchParams.get('replicaSet') ?? 'rs0', count: 1, ip: mongo.hostname },
  instanceOpts: [
    {
      port: Number(mongo.port),
      dbPath: mongoData,
      storageEngine: 'wiredTiger',
      args: ['--wiredTigerCacheSizeGB', '0.25', '--oplogSize', '128'],
    },
  ],
});

console.log(`PostgreSQL on port ${owner.port}, MongoDB on port ${mongo.port}. Press Ctrl+C to stop.`);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await replicaSet.stop({ doCleanup: false });
  try {
    run('pg_ctl', 'stop', '-m', 'fast', '-D', pgData);
  } catch {
    // Ctrl+C also reaches the server process on Windows, which may already have stopped.
  }
  process.exit();
}
replicaSet.servers[0]?.instanceInfo?.instance.mongodProcess?.once('exit', (code, signal) => {
  if (stopping) return;
  console.error(`MongoDB ended unexpectedly (code ${code}, signal ${signal}).`);
  process.exitCode = 1;
  void stop();
});
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());
