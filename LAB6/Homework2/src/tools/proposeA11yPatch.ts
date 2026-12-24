import type * as z from 'zod';
import { applyPatch } from '../a11y/applyPatch.ts';
import { preparePatch, sha256 } from '../a11y/patchPreview.ts';
import type { PatchRequest } from '../a11y/patchTypes.ts';
import type { patchReportSchema } from '../mcp/contracts.ts';
import type { GrantStore } from '../security/grantStore.ts';
import { ToolFailure } from '../security/projectRoot.ts';

// ponytail: one global write queue; use one queue per target if parallel patches are ever needed.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Applies a patch only when `token` is an unused grant for exactly this path, diff and source revision.
 * `grants` is null when no trusted host started the server; every call is then refused.
 */
export function proposeA11yPatch(root: string, grants: GrantStore | null, request: PatchRequest, token: unknown): Promise<z.infer<typeof patchReportSchema>> {
  const run = queue.then(async () => {
    if (!grants) throw new ToolFailure('Patching is disabled because no trusted approval host started this server. Nothing was changed.');
    const grant = grants.consume(token);
    // The diff is rebuilt here from the current source, so the caller cannot supply its own patch text.
    const patch = await preparePatch(root, request);
    if (grant.path !== patch.path || grant.diffSha256 !== patch.diffSha256 || grant.sourceSha256 !== patch.sourceSha256) {
      throw new ToolFailure('The approval does not match this patch, or the source changed after the review. Nothing was changed.');
    }
    await applyPatch(root, patch);
    return { applied: true as const, patchId: patch.id, path: patch.path, diff: patch.diff, sourceSha256: patch.sourceSha256, resultSha256: sha256(patch.after) };
  });
  queue = run.catch(() => {});
  return run;
}
