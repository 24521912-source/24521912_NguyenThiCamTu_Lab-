import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { EVIDENCE_ARTIFACT, EVIDENCE_WORKFLOW } from '../src/github/read-client.ts';

interface Step {
  uses?: string;
  run?: string;
  if?: string;
  with?: Record<string, unknown>;
  env?: Record<string, string>;
}
interface Job {
  'timeout-minutes'?: number;
  permissions?: Record<string, string>;
  steps: Step[];
}
interface Workflow {
  name: string;
  on: Record<string, unknown>;
  permissions: Record<string, string>;
  jobs: Record<string, Job>;
}

function load(path: string) {
  const text = readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');
  const workflow = parse(text) as Workflow;
  const jobs = Object.values(workflow.jobs);
  return { text, workflow, jobs, steps: jobs.flatMap((job) => job.steps) };
}

/** Rules that hold for every workflow of this project. */
function checkCommonRules({ jobs, steps }: ReturnType<typeof load>) {
  for (const job of jobs) expect(job['timeout-minutes']).toBeLessThanOrEqual(15);
  for (const step of steps) {
    if (step.uses) expect(step.uses).toMatch(/^actions\/[a-z-]+@[0-9a-f]{40}$/);
    if (step.uses?.startsWith('actions/checkout@')) expect(step.with?.['persist-credentials']).toBe(false);
    // Values reach the shell only through env, never through text substitution.
    expect(step.run ?? '').not.toContain('${{');
  }
}

describe('pr-evidence.yml (untrusted)', () => {
  const evidence = load(EVIDENCE_WORKFLOW);
  const { text, workflow, jobs, steps } = evidence;

  test('follows the common rules', () => checkCommonRules(evidence));

  test('runs only on pull_request with a read-only token and no secrets', () => {
    expect(Object.keys(workflow.on)).toEqual(['pull_request']);
    expect(workflow.permissions).toEqual({ contents: 'read' });
    for (const job of jobs) expect(job.permissions).toBeUndefined();
    expect(text).not.toMatch(/secrets\.|github\.token|GITHUB_TOKEN/);
  });

  test('checks out the exact head commit', () => {
    const checkouts = steps.filter((step) => step.uses?.startsWith('actions/checkout@'));
    expect(checkouts).toHaveLength(jobs.length);
    for (const step of checkouts) expect(step.with?.ref).toBe('${{ github.event.pull_request.head.sha }}');
  });

  test('uploads one plain artifact and always cleans up', () => {
    const uploads = steps.filter((step) => step.uses?.startsWith('actions/upload-artifact@'));
    expect(uploads).toHaveLength(1);
    expect(uploads[0]!.with).toMatchObject({ archive: false, 'if-no-files-found': 'error' });
    expect(String(uploads[0]!.with?.path).endsWith(`/${EVIDENCE_ARTIFACT}`)).toBe(true);
    const last = workflow.jobs.evidence!.steps.at(-1)!;
    expect(last.if).toBe('always()');
    expect(last.run).toContain('docker rm --force');
  });
});

describe('pr-review.yml (trusted)', () => {
  const review = load('.github/workflows/pr-review.yml');
  const { text, workflow, steps } = review;
  const { synthesize, publish } = workflow.jobs as { synthesize: Job; publish: Job };

  test('follows the common rules', () => checkCommonRules(review));

  test('starts only after the evidence workflow and never checks out pull request code', () => {
    expect(workflow.on).toEqual({ workflow_run: { workflows: [load(EVIDENCE_WORKFLOW).workflow.name], types: ['completed'] } });
    for (const step of steps.filter(({ uses }) => uses?.startsWith('actions/checkout@'))) {
      expect(step.with).toEqual({ 'persist-credentials': false });
    }
  });

  test('only the publisher can write, and only to pull requests', () => {
    expect(workflow.permissions).toEqual({});
    expect(synthesize.permissions).toEqual({ contents: 'read', actions: 'read', 'pull-requests': 'read' });
    expect(publish.permissions).toEqual({ contents: 'read', actions: 'read', 'pull-requests': 'write' });
  });

  test('keeps the Gemini key and the MCP token away from the publisher', () => {
    expect(JSON.stringify(publish)).not.toContain('secrets.');
    expect(text.match(/secrets\.\w+/g)).toEqual(['secrets.GEMINI_API_KEY', 'secrets.MCP_AUTH_TOKEN']);
  });
});

test('only the comment publisher sends write requests, and none can merge or approve', () => {
  const root = new URL('../', import.meta.url);
  const files = ['src', 'scripts'].flatMap((folder) =>
    readdirSync(new URL(folder, root), { recursive: true, encoding: 'utf8' })
      .filter((name) => name.endsWith('.ts'))
      .map((name) => `${folder}/${name.replaceAll('\\', '/')}`),
  );
  expect(files).toContain('src/publish/comment.ts');
  for (const file of files) {
    const source = readFileSync(new URL(file, root), 'utf8');
    if (file !== 'src/publish/comment.ts') expect(source, file).not.toMatch(/'(?:PATCH|PUT|DELETE)'|method: 'POST'/);
    expect(source, file).not.toMatch(/\/merges?\b|\/reviews\b|\/contents\b|\/git\/refs|graphql/);
  }
});

test('the preview container gets no privileges, volumes or variables from the host', () => {
  for (const script of ['preview.sh', 'preview.ps1']) {
    const text = readFileSync(new URL(`../scripts/${script}`, import.meta.url), 'utf8');
    for (const flag of ['--read-only', '--cap-drop ALL', '--security-opt no-new-privileges', '--memory 256m', '--cpus 1', '--pids-limit 64', '--user 1000:1000', '127.0.0.1:4173:4173']) {
      expect(text, script).toContain(flag);
    }
    expect(text, script).not.toMatch(/--privileged|--volume|--mount|--env|docker\.sock|--network host/);
  }
});
