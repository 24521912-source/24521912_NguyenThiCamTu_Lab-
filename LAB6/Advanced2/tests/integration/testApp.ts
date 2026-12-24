import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { afterAll, beforeAll } from 'vitest';

import { createApp } from '../../src/app.ts';
import type { RoleName } from '../../src/auth/permissions.ts';
import type { TokenVerifier } from '../../src/auth/tokenVerifier.ts';
import { ensureContentIndexes } from '../../src/content/models/index.ts';
import { connectMongo, disconnectMongo } from '../../src/db/mongo.ts';
import { connectPrisma } from '../../src/db/prismaClient.ts';
import type { PrismaClient } from '../../src/generated/prisma/client.ts';
import { findOrCreateUser } from '../../src/identity/userRepository.ts';
import { createPusherPublisher } from '../../src/realtime/publisher.ts';
import { testUrls } from './databases.ts';

/** Stands in for Firebase: the token "uid:<uid>" proves the identity <uid>. Exists only in the tests. */
export const verifyTestToken: TokenVerifier = async (token) => {
  const uid = /^uid:(.+)$/.exec(token)?.[1];
  if (!uid) throw new Error('internal verifier detail');
  return uid;
};

/** The real Pusher SDK signs offline with placeholder credentials. Nothing is ever sent. */
const signingOnly = createPusherPublisher({ appId: '1', key: 'test-key', secret: 'test-secret', cluster: 'mt1' });

export interface TestUser {
  id: string;
  uid: string;
}

/** The real application, connected with the restricted runtime role. */
export function useTestApp() {
  let prisma: PrismaClient;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    prisma = await connectPrisma(testUrls.runtime());
    await connectMongo(testUrls.mongo());
    await ensureContentIndexes();
    app = createApp({
      prisma,
      verifyToken: verifyTestToken,
      publisher: signingOnly,
      clientConfig: { signInUrl: 'http://127.0.0.1/unused', pusher: null },
    });
  });
  afterAll(async () => {
    await disconnectMongo();
    await prisma?.$disconnect();
  });

  return {
    get prisma() {
      return prisma;
    },
    get app() {
      return app;
    },
    /** A new user with exactly the given roles. */
    async createUser(...roles: RoleName[]): Promise<TestUser> {
      const uid = `test-${randomUUID()}`;
      const { id } = await findOrCreateUser(prisma, uid);
      await prisma.userRole.deleteMany({ where: { userId: id } });
      const rows = await prisma.role.findMany({ where: { name: { in: roles } } });
      await prisma.userRole.createMany({ data: rows.map((role) => ({ userId: id, roleId: role.id })) });
      return { id, uid };
    },
    send(user: TestUser, method: 'get' | 'post' | 'patch', path: string, body?: object) {
      return request(app)[method](path).set('Authorization', `Bearer uid:${user.uid}`).send(body);
    },
  };
}
