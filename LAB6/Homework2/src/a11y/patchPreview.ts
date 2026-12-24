import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { ToolFailure } from '../security/projectRoot.ts';
import { applyFix, resolveEditable } from './patchPolicy.ts';
import type { PatchRequest, PreparedPatch } from './patchTypes.ts';

const MAX_SOURCE_BYTES = 256 * 1024;
const CONTEXT_LINES = 3;

export const sha256 = (data: string | Buffer): string => createHash('sha256').update(data).digest('hex');

/** Unified diff for one replaced run of lines. A fix always changes a single place, so one hunk is enough. */
export function unifiedDiff(file: string, before: string, after: string): string {
  const oldLines = before.split(/(?<=\n)/);
  const newLines = after.split(/(?<=\n)/);
  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start]) start += 1;
  let same = 0;
  while (same < oldLines.length - start && same < newLines.length - start && oldLines.at(-1 - same) === newLines.at(-1 - same)) same += 1;

  const from = Math.max(0, start - CONTEXT_LINES);
  const tail = Math.min(same, CONTEXT_LINES);
  const render = (prefix: string, lines: string[]) =>
    lines.map((line) => prefix + (line.endsWith('\n') ? line : `${line}\n\\ No newline at end of file\n`)).join('');
  const oldEnd = oldLines.length - same;
  const newEnd = newLines.length - same;
  return (
    `--- a/${file}\n+++ b/${file}\n` +
    `@@ -${from + 1},${oldEnd + tail - from} +${from + 1},${newEnd + tail - from} @@\n` +
    render(' ', oldLines.slice(from, start)) +
    render('-', oldLines.slice(start, oldEnd)) +
    render('+', newLines.slice(start, newEnd)) +
    render(' ', oldLines.slice(oldEnd, oldEnd + tail))
  );
}

/** Builds the exact patch for a request. It reads the target and never writes. */
export async function preparePatch(root: string, request: PatchRequest): Promise<PreparedPatch> {
  const { absolute, relative } = await resolveEditable(root, request.path);
  const info = await stat(absolute);
  if (!info.isFile() || info.size > MAX_SOURCE_BYTES) throw new ToolFailure('The target is not a regular source file of supported size.');
  const before = await readFile(absolute);
  const text = before.toString('utf8');
  if (!Buffer.from(text, 'utf8').equals(before)) throw new ToolFailure('The target is not valid UTF-8 text.');

  const updated = applyFix(relative, text, request);
  const diff = unifiedDiff(relative, text, updated);
  const diffSha256 = sha256(diff);
  const sourceSha256 = sha256(before);
  return {
    id: sha256(JSON.stringify([relative, diffSha256, sourceSha256])).slice(0, 16),
    path: relative,
    diffSha256,
    sourceSha256,
    diff,
    absolutePath: absolute,
    before,
    after: Buffer.from(updated, 'utf8'),
  };
}
