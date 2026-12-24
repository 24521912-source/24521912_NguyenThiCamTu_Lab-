import { randomUUID } from 'node:crypto';
import { readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ToolFailure } from '../security/projectRoot.ts';
import { resolveEditable } from './patchPolicy.ts';
import type { PreparedPatch } from './patchTypes.ts';

/** Replaces the target in one step after checking again that it is still the reviewed revision. */
export async function applyPatch(root: string, patch: PreparedPatch): Promise<void> {
  const temporary = path.join(path.dirname(patch.absolutePath), `.${path.basename(patch.absolutePath)}.${randomUUID()}.tmp`);
  try {
    const { mode } = await stat(patch.absolutePath);
    await writeFile(temporary, patch.after, { flag: 'wx', mode });
    const { absolute } = await resolveEditable(root, patch.path);
    if (absolute !== patch.absolutePath || !(await readFile(absolute)).equals(patch.before)) {
      throw new ToolFailure('The source changed during the operation. Nothing was changed.');
    }
    await rename(temporary, absolute);
  } catch (error) {
    if (error instanceof ToolFailure) throw error;
    throw new ToolFailure('The file could not be written. Nothing was changed.');
  } finally {
    await rm(temporary, { force: true });
  }
  if (!(await readFile(patch.absolutePath)).equals(patch.after)) throw new ToolFailure('The written file does not match the approved patch.');
}
