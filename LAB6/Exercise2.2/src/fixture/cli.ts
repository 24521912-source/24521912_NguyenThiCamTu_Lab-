import { join } from 'node:path';
import { startFixtureServer } from './server.ts';
import { EXERCISE_ROOT, prepareWorkspace } from './workspace.ts';

const workDir = await prepareWorkspace(join(EXERCISE_ROOT, '.qa-work', 'app'));
const server = await startFixtureServer(workDir, Number(process.env.FIXTURE_PORT ?? 4173));
console.log(`QA fixture (seeded defects) serving ${workDir} at ${server.origin}`);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => void server.close().then(() => process.exit(0)));
}
