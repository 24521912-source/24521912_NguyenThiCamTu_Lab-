import * as z from 'zod';
import { ReviewError, type GitHubOptions } from '../github/read-client.ts';
import { COMMENT_MARKER } from '../review/markdown.ts';

const BOT = 'github-actions[bot]';
const PAGE_SIZE = 100;
const MAX_PAGES = 10;

const commentsSchema = z.array(
  z.object({ id: z.int().positive(), body: z.string().nullish(), user: z.object({ login: z.string(), type: z.string() }).nullable() }),
);

/**
 * Creates the review comment of a pull request, or updates it when this bot already wrote one.
 * This is the only code in the project that writes to GitHub.
 */
export async function publishComment({ repository, token, fetch: send = fetch }: GitHubOptions, pullNumber: number, body: string): Promise<'created' | 'updated'> {
  const request = async (method: 'GET' | 'POST' | 'PATCH', path: string, payload?: { body: string }) => {
    const response = await send(`https://api.github.com/repos/${repository}/issues${path}`, {
      method,
      headers: { accept: 'application/vnd.github+json', authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28' },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    if (!response.ok) throw new ReviewError(`GitHub answered the ${method} request with status ${response.status}.`);
    return response;
  };

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const response = await request('GET', `/${pullNumber}/comments?per_page=${PAGE_SIZE}&page=${page}`);
    const comments = commentsSchema.parse(await response.json());
    // The marker alone is not enough, because anyone can write it into a comment.
    const own = comments.find(({ user, body: text }) => user?.login === BOT && user.type === 'Bot' && text?.startsWith(COMMENT_MARKER));
    if (own) {
      await request('PATCH', `/comments/${own.id}`, { body });
      return 'updated';
    }
    if (comments.length < PAGE_SIZE) break;
  }
  await request('POST', `/${pullNumber}/comments`, { body });
  return 'created';
}
