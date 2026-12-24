/** Checks that both databases answer and that MongoDB is an initialized replica set. */
import mongoose from 'mongoose';
import { Client } from 'pg';

import { connectMongo, disconnectMongo } from '../src/db/mongo.ts';

async function checkPostgres(): Promise<string> {
  const client = new Client({
    connectionString: process.env.MIGRATION_DATABASE_URL,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  try {
    const { rows } = await client.query<{ server_version: string }>('SHOW server_version');
    return `version ${rows[0]?.server_version}`;
  } finally {
    await client.end();
  }
}

async function checkMongo(): Promise<string> {
  await connectMongo(process.env.MONGODB_URI ?? '');
  try {
    const admin = mongoose.connection.getClient().db('admin');
    const { version } = await admin.command({ buildInfo: 1 });
    const { setName, isWritablePrimary } = await admin.command({ hello: 1 });
    if (!String(version).startsWith('8.')) throw new Error(`MongoDB 8 is required, found ${version}`);
    if (!setName || !isWritablePrimary) throw new Error('MongoDB is not an initialized replica set');
    return `version ${version}, primary of replica set ${setName}`;
  } finally {
    await disconnectMongo();
  }
}

for (const [name, check] of [['PostgreSQL', checkPostgres], ['MongoDB', checkMongo]] as const) {
  await check().then(
    (details) => console.log(`${name}: ok, ${details}`),
    (error: Error) => {
      console.error(`${name}: failed, ${error.message}`);
      process.exitCode = 1;
    },
  );
}
