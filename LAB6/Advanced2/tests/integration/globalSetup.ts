import { execSync } from 'node:child_process';

import mongoose from 'mongoose';
import { Client } from 'pg';

import { testUrls } from './databases.ts';

/** Drops the databases of the previous run, whose names always end in "_test". */
async function dropTestDatabases() {
  const name = new URL(testUrls.owner()).pathname.slice(1);
  if (!name.endsWith('_test')) throw new Error(`Refusing to drop ${name}`);

  const client = new Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS ${client.escapeIdentifier(name)} WITH (FORCE)`);
  await client.end();

  const mongo = await mongoose.createConnection(testUrls.mongo()).asPromise();
  if (!mongo.name.endsWith('_test')) throw new Error(`Refusing to drop ${mongo.name}`);
  await mongo.dropDatabase();
  await mongo.close();
}

/** Prepares fresh test databases with the real role script, migrations and seed. */
export default async function setup() {
  await dropTestDatabases();
  const env = { ...process.env, MIGRATION_DATABASE_URL: testUrls.owner(), BOOTSTRAP_ADMIN_UID: '' };
  // The role belongs to the whole server, so this step uses the normal addresses.
  execSync('npm run db:role', { stdio: 'pipe' });
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx prisma db seed', { env, stdio: 'pipe' });
  // The second run proves that the seed can be repeated.
  execSync('npx prisma db seed', { env, stdio: 'pipe' });
}
