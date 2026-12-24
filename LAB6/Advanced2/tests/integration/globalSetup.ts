import { execSync } from 'node:child_process';

import { testUrls } from './databases.ts';

/** Runs the real migrations and the real seed, twice, against the test database. */
export default function setup() {
  const env = { ...process.env, MIGRATION_DATABASE_URL: testUrls.owner(), BOOTSTRAP_ADMIN_UID: '' };
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx prisma db seed', { env, stdio: 'pipe' });
  execSync('npx prisma db seed', { env, stdio: 'pipe' });
}
