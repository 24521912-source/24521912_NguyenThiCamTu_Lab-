import { createHash, randomUUID } from 'node:crypto';
import { lstat, readFile, realpath, writeFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { z } from 'zod';

/** What the model may propose: one exact text replacement in one allowlisted file. */
export const patchEditSchema = z.strictObject({
  path: z.string().min(1).max(200),
  find: z.string().min(1).max(2000),
  replace: z.string().max(2000),
  reason: z.string().min(1).max(500),
  expectedChecks: z.array(z.string().min(1).max(200)).min(1).max(5),
});
export type PatchEdit = z.infer<typeof patchEditSchema>;

/** Host-built proposal. Hashes bind an approval to the exact change and the exact current file. */
export interface PatchProposal extends PatchEdit {
  id: string;
  baseSha256: string;
  patchSha256: string;
  diff: string;
}

export class PatchRejected extends Error {
  override name = 'PatchRejected';
}

export const sha256 = (text: string): string => createHash('sha256').update(text).digest('hex');

function renderDiff(path: string, before: string, after: string, index: number): string {
  const line = before.slice(0, index).split('\n').length;
  const minus = before.slice(index).split('\n')[0] ?? '';
  const plusLines = after.slice(index).split('\n')[0] ?? '';
  return [`--- a/${path}`, `+++ b/${path}`, `@@ line ${line} @@`, `-${minus}`, `+${plusLines}`].join('\n');
}

/** Applies approved replacements to allowlisted files inside one root. No other filesystem access. */
export class PatchService {
  readonly root: string;
  private readonly allowedFiles: ReadonlySet<string>;

  constructor(root: string, allowedFiles: readonly string[]) {
    this.root = resolve(root);
    this.allowedFiles = new Set(allowedFiles);
  }

  /** Rejects traversal, absolute paths, non-allowlisted files, symlinks and real paths outside the root. */
  async resolveSafe(path: string): Promise<string> {
    if (isAbsolute(path) || path.includes('\0') || path.split(/[\\/]/).includes('..') || !this.allowedFiles.has(path)) {
      throw new PatchRejected(`Path is not an allowed fixture file: ${path}`);
    }
    const full = resolve(this.root, path);
    if (!full.startsWith(this.root + sep)) throw new PatchRejected(`Path escapes the fixture root: ${path}`);
    if ((await lstat(full)).isSymbolicLink()) throw new PatchRejected(`Symbolic links are not patched: ${path}`);
    const [realRoot, realFull] = await Promise.all([realpath(this.root), realpath(full)]);
    const rel = relative(realRoot, realFull);
    if (rel.startsWith('..') || isAbsolute(rel)) throw new PatchRejected(`Real path escapes the fixture root: ${path}`);
    return realFull;
  }

  async propose(input: unknown): Promise<PatchProposal> {
    const parsed = patchEditSchema.safeParse(input);
    if (!parsed.success) throw new PatchRejected(`Invalid patch proposal: ${parsed.error.issues.map((i) => i.message).join('; ')}`);
    const edit = parsed.data;
    const before = await readFile(await this.resolveSafe(edit.path), 'utf8');
    const index = before.indexOf(edit.find);
    if (index < 0 || before.indexOf(edit.find, index + 1) >= 0) {
      throw new PatchRejected('The text to replace must occur exactly once in the target file');
    }
    const after = before.slice(0, index) + edit.replace + before.slice(index + edit.find.length);
    const baseSha256 = sha256(before);
    return {
      ...edit,
      id: randomUUID(),
      baseSha256,
      patchSha256: sha256(JSON.stringify([edit.path, edit.find, edit.replace, baseSha256])),
      diff: renderDiff(edit.path, before, after, index),
    };
  }

  /**
   * Writes the patch only if `authorize` confirms a human approval for this exact proposal,
   * and only if the file still has the content the proposal was built from.
   */
  async apply(proposal: PatchProposal, authorize: (proposal: PatchProposal) => boolean): Promise<void> {
    const expected = sha256(JSON.stringify([proposal.path, proposal.find, proposal.replace, proposal.baseSha256]));
    if (expected !== proposal.patchSha256) throw new PatchRejected('Proposal was modified after it was created');
    if (!authorize(proposal)) throw new PatchRejected('No valid human approval for this exact patch');
    const file = await this.resolveSafe(proposal.path);
    const current = await readFile(file, 'utf8');
    if (sha256(current) !== proposal.baseSha256) throw new PatchRejected('Target file changed since the proposal (stale patch)');
    const index = current.indexOf(proposal.find);
    await writeFile(file, current.slice(0, index) + proposal.replace + current.slice(index + proposal.find.length), 'utf8');
  }
}
