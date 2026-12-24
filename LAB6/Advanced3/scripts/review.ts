/** Trusted synthesis job. Reads verified evidence, asks Gemini, checks the answer and writes review.json. */
import { writeFile } from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';
import * as z from 'zod';
import { createReadClient } from '../src/github/read-client.ts';
import { verifySource } from '../src/publish/verify-source.ts';
import { renderReview } from '../src/review/markdown.ts';
import { synthesize } from '../src/review/synthesize.ts';
import { buildReview } from '../src/review/validate.ts';

const env = z
  .object({
    GITHUB_REPOSITORY: z.string().min(1),
    GITHUB_READ_TOKEN: z.string().min(1),
    RUN_ID: z.coerce.number(),
    HEAD_SHA: z.string(),
    GEMINI_API_KEY: z.string().min(1),
    GEMINI_MODEL: z.string().min(1),
    MCP_URL: z.url({ protocol: /^https$/ }),
    MCP_AUTH_TOKEN: z.string().min(1),
    MCP_ORIGIN: z.url(),
  })
  .parse(process.env);

const github = createReadClient({ repository: env.GITHUB_REPOSITORY, token: env.GITHUB_READ_TOKEN });
const source = await verifySource(github, env.RUN_ID, env.HEAD_SHA);
if (source) {
  const [diff, evidence] = await Promise.all([github.loadDiff(source), github.loadEvidence(source)]);
  const answer = await synthesize(
    {
      client: new GoogleGenAI({ apiKey: env.GEMINI_API_KEY }),
      model: env.GEMINI_MODEL,
      mcp: { url: env.MCP_URL, token: env.MCP_AUTH_TOKEN, origin: env.MCP_ORIGIN },
    },
    source,
  );
  const review = buildReview(answer, env.GEMINI_MODEL, diff, evidence);
  await writeFile('review.json', JSON.stringify(review));
  console.log(renderReview(review, source, env.GITHUB_REPOSITORY));
}
