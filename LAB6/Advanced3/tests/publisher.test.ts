import { describe, expect, test } from 'vitest';
import { publishComment } from '../src/publish/comment.ts';
import { parseReview, verifySource } from '../src/publish/verify-source.ts';
import { COMMENT_MARKER } from '../src/review/markdown.ts';
import type { Review } from '../src/schemas/finding.ts';
import { LIMITS } from '../src/security/limits.ts';
import { createFakeGitHub, defaultAnswers, PULL_NUMBER, REPOSITORY, RUN_ID } from './fake-github.ts';
import { SHA } from './fixtures.ts';

interface Comment {
  id: number;
  body: string;
  user: { login: string; type: string };
}
const bot = { login: 'github-actions[bot]', type: 'Bot' };

/** An in-memory issue comment API. */
function fakeComments(comments: Comment[]) {
  const writes: string[] = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    const base = `/repos/${REPOSITORY}/issues`;
    const method = init?.method ?? 'GET';
    if (method === 'GET' && url.pathname === `${base}/${PULL_NUMBER}/comments`) {
      const page = Number(url.searchParams.get('page'));
      return Response.json(comments.slice((page - 1) * 100, page * 100));
    }
    const { body } = JSON.parse(String(init?.body)) as { body: string };
    writes.push(`${method} ${url.pathname.slice(base.length)}`);
    if (method === 'POST' && url.pathname === `${base}/${PULL_NUMBER}/comments`) comments.push({ id: 1_000, body, user: bot });
    else if (method === 'PATCH') comments.find(({ id }) => url.pathname === `${base}/comments/${id}`)!.body = body;
    else return new Response(null, { status: 404 });
    return Response.json({});
  };
  const publish = (body: string) => publishComment({ repository: REPOSITORY, token: 't', fetch: fakeFetch }, PULL_NUMBER, body);
  return { comments, writes, publish };
}

describe('comment', () => {
  test('is created once and then updated', async () => {
    const { comments, writes, publish } = fakeComments([]);
    expect(await publish(`${COMMENT_MARKER}\nfirst`)).toBe('created');
    expect(await publish(`${COMMENT_MARKER}\nsecond`)).toBe('updated');
    expect(comments).toEqual([{ id: 1_000, body: `${COMMENT_MARKER}\nsecond`, user: bot }]);
    expect(writes).toEqual([`POST /${PULL_NUMBER}/comments`, 'PATCH /comments/1000']);
  });

  test('never touches comments of other people or other bot comments', async () => {
    const others = [
      { id: 1, body: `${COMMENT_MARKER} copied`, user: { login: 'contributor', type: 'User' } },
      { id: 2, body: 'Coverage report', user: bot },
    ];
    const { comments, writes, publish } = fakeComments(structuredClone(others));
    await publish(COMMENT_MARKER);
    expect(comments.slice(0, 2)).toEqual(others);
    expect(writes).toEqual([`POST /${PULL_NUMBER}/comments`]);
  });

  test('is found on a later page', async () => {
    const many = Array.from({ length: 150 }, (_, i) => ({ id: i + 1, body: i === 120 ? COMMENT_MARKER : 'hello', user: bot }));
    const { writes, publish } = fakeComments(many);
    expect(await publish(COMMENT_MARKER)).toBe('updated');
    expect(writes).toEqual(['PATCH /comments/121']);
  });

  test('reports a refused write', async () => {
    const refuse: typeof fetch = async (_input, init) => (init?.method === 'GET' ? Response.json([]) : new Response(null, { status: 403 }));
    await expect(publishComment({ repository: REPOSITORY, token: 't', fetch: refuse }, PULL_NUMBER, 'x')).rejects.toThrow('POST request with status 403');
  });
});

describe('source', () => {
  test('takes the pull request number from GitHub', async () => {
    expect(await verifySource(createFakeGitHub().client, RUN_ID, SHA)).toEqual({ runId: RUN_ID, headSha: SHA, pullNumber: PULL_NUMBER, conclusion: 'success' });
  });

  test('skips a stale run but fails for a foreign workflow', async () => {
    expect(await verifySource(createFakeGitHub({ pulls: [] }).client, RUN_ID, SHA)).toBeNull();
    const run = { ...defaultAnswers().run, path: '.github/workflows/other.yml' };
    await expect(verifySource(createFakeGitHub({ run }).client, RUN_ID, SHA)).rejects.toThrow('evidence workflow');
  });
});

describe('review file', () => {
  const source = { runId: RUN_ID, headSha: SHA, pullNumber: PULL_NUMBER, conclusion: 'success' };
  const review: Review = { headSha: SHA, model: 'gemini-test', metrics: [], findings: [], omittedFindings: 0, rejectedClaims: 0 };

  test('is accepted only for the verified commit and in the exact format', () => {
    expect(parseReview(JSON.stringify(review), source)).toEqual(review);
    expect(() => parseReview(JSON.stringify({ ...review, headSha: 'b'.repeat(40) }), source)).toThrow('another commit');
    expect(() => parseReview(JSON.stringify({ ...review, pullNumber: 1 }), source)).toThrow();
    expect(() => parseReview(' '.repeat(LIMITS.evidenceBytes + 1), source)).toThrow('larger than the limit');
  });
});
