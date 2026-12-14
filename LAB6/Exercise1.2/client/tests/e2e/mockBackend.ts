import type { Page, Request } from '@playwright/test';

/**
 * MOCKED boundaries for browser tests: Firebase Auth REST endpoints, the Express API
 * and the presigned storage PUT are all answered by page.route. Nothing here proves
 * a live Firebase, Cloudflare R2 or MongoDB integration.
 */

export const USER = { uid: 'e2e-user', email: 'tester@example.com', password: 'correct-password' };
export const UPLOAD_URL = 'https://r2.test/bucket/media/e2e-user/0f8fad5b-d9cb-469f-a165-70867728950e.png?X-Amz-Signature=abc';
export const PUBLIC_URL = 'https://cdn.test/media/e2e-user/0f8fad5b-d9cb-469f-a165-70867728950e.png';

function base64Url(value: object) {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** Unsigned JWT with the claims the Firebase client SDK reads; signatures are only checked server-side. */
function fakeIdToken() {
  const now = Math.floor(Date.now() / 1000);
  return [
    base64Url({ alg: 'RS256', typ: 'JWT' }),
    base64Url({
      iss: 'https://securetoken.google.com/e2e-project',
      aud: 'e2e-project',
      auth_time: now,
      user_id: USER.uid,
      sub: USER.uid,
      iat: now,
      exp: now + 3600,
      email: USER.email,
      firebase: { identities: { email: [USER.email] }, sign_in_provider: 'password' },
    }),
    'signature',
  ].join('.');
}

export interface MockOptions {
  storageStatus?: number;
}

export interface RecordedTraffic {
  sign: Request[];
  put: Request[];
  posts: Request[];
}

export async function mockBackend(page: Page, { storageStatus = 200 }: MockOptions = {}): Promise<RecordedTraffic> {
  const traffic: RecordedTraffic = { sign: [], put: [], posts: [] };
  const idToken = fakeIdToken();

  await page.route('https://identitytoolkit.googleapis.com/**', async (route) => {
    const url = route.request().url();

    if (url.includes('accounts:signInWithPassword')) {
      const body = route.request().postDataJSON() as { email?: string; password?: string };
      if (body.email !== USER.email || body.password !== USER.password) {
        await route.fulfill({ status: 400, json: { error: { code: 400, message: 'INVALID_LOGIN_CREDENTIALS' } } });
        return;
      }
      await route.fulfill({
        json: {
          kind: 'identitytoolkit#VerifyPasswordResponse',
          localId: USER.uid,
          email: USER.email,
          idToken,
          refreshToken: 'refresh-token',
          expiresIn: '3600',
          registered: true,
        },
      });
      return;
    }

    if (url.includes('accounts:lookup')) {
      await route.fulfill({ json: { users: [{ localId: USER.uid, email: USER.email, emailVerified: true }] } });
      return;
    }

    await route.fulfill({ status: 404, json: { error: { code: 404, message: 'NOT_MOCKED' } } });
  });

  await page.route('**/api/v2/media/sign', async (route) => {
    traffic.sign.push(route.request());
    await route.fulfill({ json: { uploadUrl: UPLOAD_URL, publicUrl: PUBLIC_URL } });
  });

  await page.route('https://r2.test/**', async (route) => {
    traffic.put.push(route.request());
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'PUT', 'Access-Control-Allow-Headers': 'Content-Type' };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: cors });
      return;
    }
    await route.fulfill({ status: storageStatus, headers: cors, body: '' });
  });

  await page.route('**/api/v2/posts', async (route) => {
    traffic.posts.push(route.request());
    const { caption, mediaUrl } = route.request().postDataJSON() as { caption: string; mediaUrl: string };
    await route.fulfill({
      status: 201,
      json: {
        _id: '665f1c2e8b3a4d0012345678',
        authorUid: USER.uid,
        username: USER.email,
        caption,
        mediaUrl,
        createdAt: new Date().toISOString(),
      },
    });
  });

  return traffic;
}

export function pngFile(sizeBytes = 1024) {
  return { name: 'evidence.png', mimeType: 'image/png', buffer: Buffer.alloc(sizeBytes, 1) };
}
