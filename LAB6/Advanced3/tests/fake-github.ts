import { createReadClient } from '../src/github/read-client.ts';
import { evidence, SHA } from './fixtures.ts';

export const REPOSITORY = 'owner/repository';
export const RUN_ID = 4242;
export const PULL_NUMBER = 7;
export const GITHUB_TOKEN = 'fixture-github-token';
const BLOB = 'https://productionresults.blob.core.windows.net/evidence?sig=fixture';

/** GitHub answers in the shape of the real API. Tests replace single parts through `overrides`. */
export function defaultAnswers() {
  return {
    run: {
      id: RUN_ID,
      path: '.github/workflows/pr-evidence.yml',
      event: 'pull_request',
      status: 'completed',
      conclusion: 'success',
      head_sha: SHA,
      head_branch: 'fix/labels & more',
      repository: { full_name: REPOSITORY },
      head_repository: { id: 99, owner: { login: 'contributor' } },
    },
    pulls: [{ number: PULL_NUMBER, state: 'open', head: { sha: SHA, repo: { id: 99 } as { id: number } | null }, base: { repo: { full_name: REPOSITORY } } }],
    files: [{ filename: 'src/App.tsx', status: 'modified', additions: 12, deletions: 3 }],
    artifacts: [{ id: 5, name: 'evidence.json', size_in_bytes: 900, expired: false }],
    location: BLOB,
    body: JSON.stringify(evidence),
  };
}
export type Answers = ReturnType<typeof defaultAnswers>;

export function createFakeGitHub(overrides: Partial<Answers> = {}) {
  const answers = { ...defaultAnswers(), ...overrides };
  const requests: { url: string; method: string; authorization: string | null }[] = [];

  const fakeFetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    requests.push({ url: url.href, method: init?.method ?? 'GET', authorization: new Headers(init?.headers).get('authorization') });
    if (url.href === answers.location) return new Response(answers.body);
    const prefix = `/repos/${REPOSITORY}`;
    switch (url.origin === 'https://api.github.com' && url.pathname) {
      case `${prefix}/actions/runs/${RUN_ID}`:
        return Response.json(answers.run);
      case `${prefix}/pulls`:
        return Response.json(url.searchParams.get('head') === 'contributor:fix/labels & more' ? answers.pulls : []);
      case `${prefix}/pulls/${PULL_NUMBER}/files`:
        return Response.json(answers.files);
      case `${prefix}/actions/runs/${RUN_ID}/artifacts`:
        return Response.json({ artifacts: answers.artifacts });
      case `${prefix}/actions/artifacts/${answers.artifacts[0]?.id}/zip`:
        return new Response(null, { status: 302, headers: { location: answers.location } });
      default:
        return Response.json({ message: 'Not Found' }, { status: 404 });
    }
  };
  return { requests, client: createReadClient({ repository: REPOSITORY, token: GITHUB_TOKEN, fetch: fakeFetch }) };
}
