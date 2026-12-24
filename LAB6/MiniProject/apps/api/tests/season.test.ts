import { demoRecords, demoUpdates, reactionSchema, snapshotSchema } from '@s3t/contracts';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';

import { ReactionModel } from '../src/models.ts';
import { publishRecords } from '../src/season.ts';
import { bearer, createTestApp, useDatabase } from './helpers.ts';

useDatabase();
const app = createTestApp();
const snapshot = async () => snapshotSchema.parse((await request(app).get('/api/v2/snapshot')).body);
const streakCounts = async () => (await snapshot()).streaks.map(({ count }) => count).reverse();

beforeEach(() => publishRecords(demoRecords));

describe('season records', () => {
  it('stores each streak change once and follows a loss, a correction and a win', async () => {
    expect(await streakCounts()).toEqual([0, 1, 2, 3, 4]);
    for (const { records } of demoUpdates) {
      expect(await publishRecords(records)).toBe(3);
      expect(await publishRecords(records)).toBe(0);
    }
    // The win keeps the value at 0, so it adds nothing.
    expect(await streakCounts()).toEqual([0, 1, 2, 3, 4, 5, 0]);
  });

  it('never replaces a correction with an older version', async () => {
    const [loss, correction] = demoUpdates;
    await publishRecords(correction!.records);
    await publishRecords({ ...loss!.records, reactions: [] });
    const { matches, standings, reactions } = await snapshot();
    expect(matches.find(({ id }) => id === 'round-13')).toEqual(correction!.records.matches[0]);
    expect(standings[0]).toEqual(correction!.records.standings[0]);
    expect(reactions[0]).toMatchObject({ createdAt: '2026-12-13T19:30:00.000Z', isDemo: true });
  });

  it('has no HTTP route that writes a result or a table, even for a moderator', async () => {
    for (const path of ['matches', 'matches/round-12', 'standings', 'streaks']) {
      for (const method of ['post', 'put', 'patch', 'delete'] as const) {
        expect((await request(app)[method](`/api/v2/${path}`).set(bearer('mod')).send({})).status).toBe(404);
      }
    }
  });
});

describe('POST /api/v2/reactions', () => {
  const body = () => ({ clientRequestId: crypto.randomUUID(), matchId: 'round-12', text: 'Again.' });
  const send = (content: object, user?: string) => request(app).post('/api/v2/reactions').set(user ? bearer(user) : {}).send(content);

  it('takes the author from the token and rejects bad input', async () => {
    expect((await send(body())).status).toBe(401);
    for (const change of [{ text: ' ' }, { text: 'x'.repeat(281) }, { authorName: 'mod' }, { isDemo: true }, { matchId: 'round-14' }, { matchId: 'none' }]) {
      expect((await send({ ...body(), ...change }, 'alice')).status).toBe(400);
    }
    const res = await send(body(), 'alice');
    expect(res.status).toBe(201);
    expect(reactionSchema.parse(res.body)).toMatchObject({ authorName: 'alice', text: 'Again.', isDemo: false, version: 1 });
  });

  it('stores a repeated request once', async () => {
    const same = body();
    const responses = await Promise.all(Array.from({ length: 5 }, () => send(same, 'alice')));
    expect(responses.map(({ status }) => status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect((await send({ ...same, text: 'Other' }, 'alice')).status).toBe(409);
    expect(await ReactionModel.countDocuments({ authorUid: 'alice-uid' })).toBe(1);
  });
});
