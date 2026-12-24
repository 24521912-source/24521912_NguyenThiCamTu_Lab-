import { existsSync } from 'node:fs';

import { defineConfig } from 'prisma/config';

// Variables that are already set win, so the tests can point the same commands elsewhere.
if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: 'node prisma/seed.ts' },
  // Schema changes use the owner role. "prisma generate" runs without any database.
  datasource: { url: process.env.MIGRATION_DATABASE_URL ?? '' },
});
