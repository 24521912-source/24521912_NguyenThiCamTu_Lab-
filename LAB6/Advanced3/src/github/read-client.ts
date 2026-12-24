import * as z from 'zod';
import { diffSchema, parseEvidence, shaSchema, type DiffMetadata, type Evidence } from '../schemas/evidence.ts';
import { LIMITS } from '../security/limits.ts';
import { boundedText } from '../security/redact.ts';

const API = 'https://api.github.com';
/** GitHub redirects artifact downloads to its blob storage. No other target is followed. */
const ARTIFACT_HOST = /^[a-z0-9]+\.blob\.core\.windows\.net$/;
export const EVIDENCE_WORKFLOW = '.github/workflows/pr-evidence.yml';
export const EVIDENCE_ARTIFACT = 'evidence.json';
const TIMEOUT_MS = 10_000;
const API_RESPONSE_BYTES = 5 * 1024 * 1024;

/** An expected failure. Its message is fixed text and may be shown to the caller. */
export class ReviewError extends Error {}
/** The pull request was closed or has a newer commit. There is nothing left to review for this run. */
export class StaleRunError extends ReviewError {}

export const runIdSchema = z.int().positive();

const runSchema = z.object({
  id: runIdSchema,
  path: z.string(),
  event: z.string(),
  status: z.string(),
  conclusion: z.string().nullable(),
  head_sha: shaSchema,
  head_branch: z.string(),
  repository: z.object({ full_name: z.string() }),
  head_repository: z.object({ id: z.number(), owner: z.object({ login: z.string() }) }),
});
const pullsSchema = z.array(
  z.object({
    number: z.int().positive(),
    state: z.string(),
    head: z.object({ sha: shaSchema, repo: z.object({ id: z.number() }).nullable() }),
    base: z.object({ repo: z.object({ full_name: z.string() }) }),
  }),
);
const filesSchema = z.array(z.object({ filename: z.string(), status: z.string(), additions: z.number(), deletions: z.number() }));
const artifactsSchema = z.object({
  artifacts: z.array(z.object({ id: z.int().positive(), name: z.string(), size_in_bytes: z.number(), expired: z.boolean() })),
});

export interface GitHubOptions {
  /** The one allowed repository, as `owner/name`. */
  repository: string;
  token: string;
  fetch?: typeof fetch;
}

/** A run whose workflow, event, commit and pull request were all confirmed with GitHub. */
export interface VerifiedSource {
  runId: number;
  headSha: string;
  pullNumber: number;
  conclusion: string | null;
}

async function readBounded(response: Response, maxBytes: number): Promise<string> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.byteLength;
    if (size > maxBytes) throw new ReviewError('The response is larger than the limit.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Reads review data from one repository. It can only send GET requests, and callers cannot supply a URL or path. */
export function createReadClient({ repository, token, fetch: send = fetch }: GitHubOptions) {
  async function get(path: string): Promise<Response> {
    return send(`${API}/repos/${repository}${path}`, {
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28' },
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  }

  async function getJson<T>(path: string, schema: z.ZodType<T>): Promise<{ data: T; hasNext: boolean }> {
    const response = await get(path);
    if (response.status !== 200) throw new ReviewError(`GitHub answered with status ${response.status}.`);
    const data = schema.parse(JSON.parse(await readBounded(response, API_RESPONSE_BYTES)));
    return { data, hasNext: response.headers.get('link')?.includes('rel="next"') ?? false };
  }

  /** Confirms that a run belongs to the evidence workflow and to the current head of one open pull request. */
  async function resolveSource(runId: number, headSha: string): Promise<VerifiedSource> {
    const { data: run } = await getJson(`/actions/runs/${runIdSchema.parse(runId)}`, runSchema);
    if (run.repository.full_name !== repository) throw new ReviewError('The run belongs to another repository.');
    if (run.path.split('@')[0] !== EVIDENCE_WORKFLOW || run.event !== 'pull_request') {
      throw new ReviewError('The run is not a pull request run of the evidence workflow.');
    }
    if (run.status !== 'completed') throw new ReviewError('The run has not completed.');
    if (run.head_sha !== headSha) throw new ReviewError('The head SHA does not match the run.');

    // run.pull_requests is empty for forks, so the pull request is found by its head branch and checked by repository ID.
    const query = new URLSearchParams({ state: 'open', per_page: '100', head: `${run.head_repository.owner.login}:${run.head_branch}` });
    const { data: pulls } = await getJson(`/pulls?${query}`, pullsSchema);
    const pull = pulls.find(
      ({ state, head, base }) =>
        state === 'open' && head.sha === headSha && head.repo?.id === run.head_repository.id && base.repo.full_name === repository,
    );
    if (!pull) throw new StaleRunError('No open pull request has this head SHA. The run is stale.');
    return { runId: run.id, headSha, pullNumber: pull.number, conclusion: run.conclusion };
  }

  async function loadDiff(source: VerifiedSource): Promise<DiffMetadata> {
    const { data: files, hasNext } = await getJson(`/pulls/${source.pullNumber}/files?per_page=${LIMITS.changedFiles}`, filesSchema);
    return diffSchema.parse({
      headSha: source.headSha,
      files: files.slice(0, LIMITS.changedFiles).map((file, index) => ({
        id: `file-${index + 1}`,
        path: boundedText(file.filename, LIMITS.text),
        status: file.status,
        additions: file.additions,
        deletions: file.deletions,
      })),
      truncated: hasNext || files.length > LIMITS.changedFiles,
    });
  }

  async function loadEvidence(source: VerifiedSource): Promise<Evidence> {
    const { data } = await getJson(`/actions/runs/${source.runId}/artifacts?name=${EVIDENCE_ARTIFACT}`, artifactsSchema);
    // A re-run adds a second artifact with the same name. The newest one has the highest ID.
    const [artifact] = data.artifacts.filter(({ name, expired }) => name === EVIDENCE_ARTIFACT && !expired).sort((a, b) => b.id - a.id);
    if (!artifact) throw new ReviewError('The run has no evidence artifact.');
    if (artifact.size_in_bytes > LIMITS.evidenceBytes) throw new ReviewError('The evidence artifact is larger than the limit.');

    const redirect = await get(`/actions/artifacts/${artifact.id}/zip`);
    const location = redirect.headers.get('location') ?? '';
    const target = URL.canParse(location) ? new URL(location) : null;
    if (redirect.status !== 302 || target?.protocol !== 'https:' || !ARTIFACT_HOST.test(target.host)) {
      throw new ReviewError('GitHub did not return a trusted artifact address.');
    }
    // The signed address needs no token, so the GitHub token is not sent to the storage host.
    const download = await send(target.href, { redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!download.ok) throw new ReviewError(`The artifact download failed with status ${download.status}.`);
    const body = await readBounded(download, LIMITS.evidenceBytes);

    let evidence: Evidence;
    try {
      evidence = parseEvidence(body);
    } catch {
      throw new ReviewError('The evidence artifact is malformed.');
    }
    if (evidence.headSha !== source.headSha) throw new ReviewError('The evidence was recorded for another commit.');
    return evidence;
  }

  return { resolveSource, loadDiff, loadEvidence };
}

export type ReadClient = ReturnType<typeof createReadClient>;
