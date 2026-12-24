import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { afterEach, expect, test } from 'vitest';
import { createServer } from '../src/mcp/server.ts';
import { READ_ONLY_TOOLS } from '../src/mcp/tools/evidence.ts';
import { LIMITS } from '../src/security/limits.ts';
import { createFakeGitHub, defaultAnswers, GITHUB_TOKEN, RUN_ID, type Answers } from './fake-github.ts';
import { evidence, SHA } from './fixtures.ts';
import { AUTH, MODERN, startApp } from './helpers.ts';

const cleanup: (() => unknown)[] = [];
afterEach(async () => {
  for (const close of cleanup.splice(0)) await close();
});

/** Calls the tools through the real HTTP endpoint. Only GitHub is replaced. */
async function connect(overrides: Partial<Answers> = {}) {
  const github = createFakeGitHub(overrides);
  const { app, url } = await startApp(() => createServer(github.client));
  const client = new Client({ name: 'test', version: '1' }, { versionNegotiation: { mode: { pin: MODERN } } });
  await client.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: AUTH } }));
  cleanup.push(() => client.close(), () => app.close());
  const call = async (name: string, args: Record<string, unknown> = { run_id: RUN_ID, head_sha: SHA }) => {
    const result = await client.callTool({ name, arguments: args });
    return { error: result.isError ? JSON.stringify(result.content) : null, data: result.structuredContent };
  };
  return { ...github, client, call };
}

test('exposes exactly the read-only tools with a run ID and a SHA as input', async () => {
  const { client } = await connect();
  const { tools } = await client.listTools();
  expect(tools.map((tool) => tool.name)).toEqual(READ_ONLY_TOOLS);
  for (const tool of tools) {
    expect(Object.keys(tool.inputSchema.properties ?? {})).toEqual(['run_id', 'head_sha']);
    expect(tool.inputSchema.additionalProperties).toBe(false);
    expect(tool.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
  }
});

test('returns structured evidence', async () => {
  const { call } = await connect();
  expect((await call('get_diff_metadata')).data).toEqual({
    headSha: SHA,
    files: [{ id: 'file-1', path: 'src/App.tsx', status: 'modified', additions: 12, deletions: 3 }],
    truncated: false,
  });
  expect((await call('get_accessibility_findings')).data).toEqual(evidence.accessibility);
  expect((await call('get_performance_summary')).data).toMatchObject({
    kind: 'synthetic-lab',
    metrics: [{ id: 'perf-lcp', valueMs: 3120 }, { id: 'perf-interaction', valueMs: 240 }],
  });
});

test('sends only GET requests to the fixed hosts and keeps the token away from storage', async () => {
  const { call, requests } = await connect();
  for (const tool of READ_ONLY_TOOLS) await call(tool);
  for (const { url, method, authorization } of requests) {
    expect(method).toBe('GET');
    if (url.startsWith('https://api.github.com/repos/owner/repository/')) expect(authorization).toBe(`Bearer ${GITHUB_TOKEN}`);
    else {
      expect(new URL(url).host).toBe('productionresults.blob.core.windows.net');
      expect(authorization).toBeNull();
    }
  }
});

test('refuses extra arguments such as a URL or a path', async () => {
  const { call, requests } = await connect();
  for (const extra of [{ url: 'http://169.254.169.254/' }, { path: '../../etc/passwd' }, { run_id: '1/../../..' }]) {
    expect((await call('get_diff_metadata', { run_id: RUN_ID, head_sha: SHA, ...extra })).error).not.toBeNull();
  }
  expect(requests).toEqual([]);
});

const { run, pulls, artifacts } = defaultAnswers();
const [pull] = pulls;
const [artifact] = artifacts;
test.each<[string, Partial<Answers>, string]>([
  ['another workflow', { run: { ...run, path: '.github/workflows/other.yml' } }, 'not a pull request run'],
  ['another event', { run: { ...run, event: 'push' } }, 'not a pull request run'],
  ['a run of another repository', { run: { ...run, repository: { full_name: 'evil/fork' } } }, 'another repository'],
  ['an unfinished run', { run: { ...run, status: 'in_progress' } }, 'not completed'],
  ['a run for another commit', { run: { ...run, head_sha: 'b'.repeat(40) } }, 'does not match the run'],
  ['a pull request that moved on', { pulls: [{ ...pull!, head: { sha: 'b'.repeat(40), repo: { id: 99 } } }] }, 'stale'],
  ['the same branch name in another fork', { pulls: [{ ...pull!, head: { sha: SHA, repo: { id: 100 } } }] }, 'stale'],
  ['a missing artifact', { artifacts: [] }, 'no evidence artifact'],
  ['an expired artifact', { artifacts: [{ ...artifact!, expired: true }] }, 'no evidence artifact'],
  ['an oversized artifact', { artifacts: [{ ...artifact!, size_in_bytes: LIMITS.evidenceBytes + 1 }] }, 'larger than the limit'],
  ['an artifact with a false size', { body: ' '.repeat(LIMITS.evidenceBytes + 1) }, 'larger than the limit'],
  ['a zip file', { body: 'PK\u0003\u0004' }, 'malformed'],
  ['an artifact with extra fields', { body: JSON.stringify({ ...evidence, prNumber: 1 }) }, 'malformed'],
  ['evidence for another commit', { body: JSON.stringify({ ...evidence, headSha: 'b'.repeat(40) }) }, 'another commit'],
  ['an untrusted download host', { location: 'https://blob.core.windows.net.evil.example/x' }, 'trusted artifact address'],
  ['a plain HTTP download', { location: 'http://a.blob.core.windows.net/x' }, 'trusted artifact address'],
])('rejects %s', async (_name, overrides, message) => {
  const { call } = await connect(overrides);
  const { error } = await call('get_accessibility_findings');
  expect(error).toContain(message);
  expect(error).not.toContain(GITHUB_TOKEN);
});

test('bounds and redacts file names', async () => {
  const token = `ghp_${'a1'.repeat(18)}`;
  const file = { status: 'added', additions: 1, deletions: 0 };
  const files = [{ ...file, filename: `${token}.txt` }, ...Array.from({ length: 120 }, (_, i) => ({ ...file, filename: `${i}${'x'.repeat(400)}` }))];
  const { data } = await (await connect({ files })).call('get_diff_metadata');
  const diff = data as { files: { path: string }[]; truncated: boolean };
  expect(diff.truncated).toBe(true);
  expect(diff.files).toHaveLength(LIMITS.changedFiles);
  expect(JSON.stringify(diff)).not.toContain(token);
  expect(Math.max(...diff.files.map((f) => f.path.length))).toBeLessThanOrEqual(LIMITS.text);
});

test('hides unexpected errors', async () => {
  const { error } = await (await connect({ files: [{ filename: 'internal detail' } as never] })).call('get_diff_metadata');
  expect(error).toContain('could not be read');
  expect(error).not.toContain('internal detail');
});
