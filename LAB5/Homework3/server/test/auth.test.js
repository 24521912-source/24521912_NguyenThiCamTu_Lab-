import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

import { createApp } from '../src/app.js';

const TEST_TOKEN = 'header.payload.signature';

function createTestApp(verifyIdToken) {
  return createApp({ verifyIdToken });
}

function firebaseError(code) {
  return Object.assign(
    new Error('Firebase verification failed.'),
    { code },
  );
}

test('missing Authorization header returns 401', async () => {
  let verificationCalls = 0;

  const app = createTestApp(async () => {
    verificationCalls += 1;
  });

  const response = await request(app)
    .get('/api/auth/me');

  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'UNAUTHORIZED');
  assert.equal(verificationCalls, 0);
});

test('an unsupported authorization scheme returns 401', async () => {
  let verificationCalls = 0;

  const app = createTestApp(async () => {
    verificationCalls += 1;
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', 'Basic credentials');

  assert.equal(response.status, 401);
  assert.equal(verificationCalls, 0);
});

test('a malformed Bearer token returns 401', async () => {
  let verificationCalls = 0;

  const app = createTestApp(async () => {
    verificationCalls += 1;
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', 'Bearer invalid-token');

  assert.equal(response.status, 401);
  assert.equal(verificationCalls, 0);
});

test('an invalid Firebase token returns 401', async () => {
  const app = createTestApp(async () => {
    throw firebaseError('auth/invalid-id-token');
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 401);
  assert.equal(response.body.error, 'UNAUTHORIZED');
});

test('an expired Firebase token returns 401', async () => {
  const app = createTestApp(async () => {
    throw firebaseError('auth/id-token-expired');
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 401);
});

test('a Firebase argument error returns 401', async () => {
  const app = createTestApp(async () => {
    throw firebaseError('auth/argument-error');
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 401);
});

test('a valid token returns the verified user identity', async () => {
  const app = createTestApp(async (token) => {
    assert.equal(token, TEST_TOKEN);

    return {
      uid: 'verified-user-001',
      name: 'Verified User',
      email: 'private@example.com',
    };
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 200);

  assert.deepEqual(response.body, {
    user: {
      uid: 'verified-user-001',
      name: 'Verified User',
    },
  });

  assert.equal(
    response.headers['cache-control'],
    'no-store',
  );
});

test('client-supplied identity cannot replace verified identity', async () => {
  const app = createTestApp(async () => ({
    uid: 'verified-user',
    name: 'Verified User',
  }));

  const response = await request(app)
    .get('/api/auth/me')
    .query({
      uid: 'spoofed-user',
      name: 'Fake Admin',
      role: 'admin',
    })
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.uid, 'verified-user');
  assert.equal(response.body.user.name, 'Verified User');
  assert.equal(response.body.user.role, undefined);
});

test('verified tokens without a user ID are rejected', async () => {
  const app = createTestApp(async () => ({
    name: 'Unknown User',
  }));

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 401);
});

test('users without a display name receive a safe fallback', async () => {
  const app = createTestApp(async () => ({
    uid: 'verified-user',
  }));

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 200);
  assert.equal(response.body.user.name, 'Chat User');
});

test('authentication service failures return 503', async () => {
  const app = createTestApp(async () => {
    throw new Error('Service unavailable.');
  });

  const response = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${TEST_TOKEN}`);

  assert.equal(response.status, 503);

  assert.equal(
    response.body.error,
    'AUTH_SERVICE_UNAVAILABLE',
  );
});