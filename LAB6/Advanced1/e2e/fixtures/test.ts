import { randomUUID } from 'node:crypto';

import { test as base, expect } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';

import type { CreatePostRequest, Post } from '../../src/shared/post.schema.ts';
import { API_URL, AUTH_EMULATOR } from './environment.ts';
import { installPusherFixture } from './pusher.ts';

export { expect };

export interface Account {
  uid: string;
  email: string;
  token: string;
}

const PASSWORD = 'e2e-password';

/** Direct access to the API and to the state behind it, without the browser. */
function createBackend(request: APIRequestContext) {
  return {
    async createAccount(name: string): Promise<Account> {
      const email = `${name}-${randomUUID()}@example.com`;
      const response = await request.post(
        `http://${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=e2e`,
        { data: { email, password: PASSWORD, returnSecureToken: true } },
      );
      const { localId, idToken } = (await response.json()) as { localId: string; idToken: string };
      return { uid: localId, email, token: idToken };
    },
    post: (account: Account, data: CreatePostRequest) =>
      request.post(`${API_URL}/api/posts`, { data, headers: { Authorization: `Bearer ${account.token}` } }),
    /** What MongoDB holds for the account, and the events the API published for it. */
    async stored(account: Account) {
      const response = await request.get(`${API_URL}/__test__/records/${account.uid}`);
      return (await response.json()) as { records: CreatePostRequest[]; events: Post[] };
    },
    expireSessions: (account: Account) => request.post(`${API_URL}/__test__/expire/${account.uid}`),
  };
}

export async function signIn(page: Page, account: Account) {
  await page.goto('/');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await waitUntilLive(page);
}

export const waitUntilLive = (page: Page) => expect(page.getByText('Live updates are on.')).toBeVisible();

export async function writePost(page: Page, content: string) {
  await page.getByLabel('New post').fill(content);
  await page.getByRole('button', { name: 'Post', exact: true }).click();
}

export const cards = (page: Page) => page.getByRole('article');
export const card = (page: Page, state: 'Pending Sync' | 'Posted' | 'Not posted', content: string) =>
  page.getByRole('article', { name: `${state}: ${content}`, exact: true });
export const syncStatus = (page: Page) => page.getByRole('status');

/** Bodies of the POST requests that the page sends from now on. */
export function recordPosts(page: Page) {
  const bodies: CreatePostRequest[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().endsWith('/api/posts')) {
      bodies.push(request.postDataJSON() as CreatePostRequest);
    }
  });
  return bodies;
}

/** Reads the browser's real IndexedDB without any application code. */
export function readQueue(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, unknown>[]>((resolve, reject) => {
        const open = indexedDB.open('advanced1-offline');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const all = open.result.transaction('operations').objectStore('operations').getAll();
          all.onsuccess = () => {
            open.result.close();
            resolve(all.result as Record<string, unknown>[]);
          };
        };
      }),
  );
}

interface Fixtures {
  backend: ReturnType<typeof createBackend>;
  pusher: Awaited<ReturnType<typeof installPusherFixture>>;
  alice: Account;
}

export const test = base.extend<Fixtures>({
  backend: async ({ request }, use) => use(createBackend(request)),
  pusher: [async ({ context }, use) => use(await installPusherFixture(context)), { auto: true }],
  alice: async ({ backend }, use) => use(await backend.createAccount('alice')),
});
