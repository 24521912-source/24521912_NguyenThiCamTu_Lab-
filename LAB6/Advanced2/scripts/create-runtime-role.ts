/** Runs create-runtime-role.sql as the owner, with the password taken from DATABASE_URL. */
import { readFile } from 'node:fs/promises';

import { Client } from 'pg';

const runtime = new URL(process.env.DATABASE_URL ?? '');
if (runtime.username !== 'polyglot_app' || !runtime.password) {
  throw new Error('DATABASE_URL must contain the user polyglot_app and a password.');
}

const client = new Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
await client.connect();
try {
  await client.query("SELECT set_config('polyglot.runtime_password', $1, false)", [
    decodeURIComponent(runtime.password),
  ]);
  await client.query(await readFile(new URL('create-runtime-role.sql', import.meta.url), 'utf8'));
  console.log('Role polyglot_app is ready.');
} finally {
  await client.end();
}
