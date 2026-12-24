/** Publisher job. Has no Gemini key. Checks the source again and writes one comment. */
import { readFile } from 'node:fs/promises';
import * as z from 'zod';
import { createReadClient } from '../src/github/read-client.ts';
import { publishComment } from '../src/publish/comment.ts';
import { parseReview, verifySource } from '../src/publish/verify-source.ts';
import { renderReview } from '../src/review/markdown.ts';

const env = z
  .object({ GITHUB_REPOSITORY: z.string().min(1), GITHUB_TOKEN: z.string().min(1), RUN_ID: z.coerce.number(), HEAD_SHA: z.string() })
  .parse(process.env);
const github = { repository: env.GITHUB_REPOSITORY, token: env.GITHUB_TOKEN };

const source = await verifySource(createReadClient(github), env.RUN_ID, env.HEAD_SHA);
if (source) {
  const review = parseReview(await readFile('review.json', 'utf8'), source);
  const result = await publishComment(github, source.pullNumber, renderReview(review, source, env.GITHUB_REPOSITORY));
  console.log(`Review comment ${result} on pull request ${source.pullNumber}.`);
}
