import { execSync } from 'node:child_process';

import { testUrls } from './databases.ts';

/** Prepares the test database with the real role script, migrations and seed. */
export default function setup() {
  const env = { ...process.env, MIGRATION_DATABASE_URL: testUrls.owner(), BOOTSTRAP_ADMIN_UID: '' };
  // The role belongs to the whole server, so this step uses the normal addresses.
  execSync('npm run db:role', { stdio: 'pipe' });
  execSync('npx prisma migrate deploy', { env, stdio: 'pipe' });
  execSync('npx prisma db seed', { env, stdio: 'pipe' });
  // The second run proves that the seed can be repeated.
  execSync('npx prisma db seed', { env, stdio: 'pipe' });
}
