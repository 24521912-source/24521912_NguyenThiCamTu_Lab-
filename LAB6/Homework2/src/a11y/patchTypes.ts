import type * as z from 'zod';
import type { patchInputSchema } from '../mcp/contracts.ts';

export type PatchRequest = z.infer<typeof patchInputSchema>;

/** One exact change to one file. The hashes identify the reviewed diff and the revision it applies to. */
export interface PatchCandidate {
  /** Derived from the three fields below, so identical inputs always give the same id. */
  id: string;
  path: string;
  diffSha256: string;
  sourceSha256: string;
  diff: string;
}

/** A candidate plus what the server needs to apply it. */
export interface PreparedPatch extends PatchCandidate {
  absolutePath: string;
  before: Buffer;
  after: Buffer;
}
