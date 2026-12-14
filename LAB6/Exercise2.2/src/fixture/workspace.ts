import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const EXERCISE_ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const PRISTINE_FIXTURE_DIR = fileURLToPath(new URL('../../fixtures/app/', import.meta.url));

/** Copies the pristine fixture into an ignored work directory so demo patches never touch tracked files. */
export async function prepareWorkspace(workDir: string): Promise<string> {
  await rm(workDir, { recursive: true, force: true });
  await mkdir(workDir, { recursive: true });
  await cp(PRISTINE_FIXTURE_DIR, workDir, { recursive: true });
  return workDir;
}
