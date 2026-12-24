import { ReviewError, StaleRunError, type ReadClient, type VerifiedSource } from '../github/read-client.ts';
import { reviewSchema, type Review } from '../schemas/finding.ts';
import { LIMITS } from '../security/limits.ts';

/** Confirms the run with GitHub. Returns null for a stale run, which is normal after a new push and not a failure. */
export async function verifySource(github: Pick<ReadClient, 'resolveSource'>, runId: number, headSha: string): Promise<VerifiedSource | null> {
  try {
    return await github.resolveSource(runId, headSha);
  } catch (error) {
    if (!(error instanceof StaleRunError)) throw error;
    console.log(`Skipped: ${error.message}`);
    return null;
  }
}

/** Parses the review of the synthesis job and ties it to the verified commit. */
export function parseReview(body: string, source: VerifiedSource): Review {
  if (Buffer.byteLength(body) > LIMITS.evidenceBytes) throw new ReviewError('The review is larger than the limit.');
  const review = reviewSchema.parse(JSON.parse(body));
  if (review.headSha !== source.headSha) throw new ReviewError('The review was written for another commit.');
  return review;
}
