import { deltaSchema } from '@s3t/contracts';
import type { Delta } from '@s3t/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PetitionModel, PostModel } from '../src/models.ts';
import { startChangeFeed } from '../src/realtime.ts';
import type { ChangeFeed, PublishDeltas } from '../src/realtime.ts';
import { savePost, useDatabase } from './helpers.ts';

useDatabase();

const published: Delta[] = [];
const publish = vi.fn<PublishDeltas>();
let feed: ChangeFeed;

beforeEach(async () => {
  published.length = 0;
  publish.mockReset().mockImplementation(async (deltas) => void published.push(...deltas));
  feed = await startChangeFeed(publish);
});
afterEach(() => feed.close());

const summary = () => published.map((delta) => ('record' in delta ? [delta.entity, delta.record.id, delta.record.version] : [delta.entity, delta.id]));

describe('Change Stream feed', () => {
  it('publishes inserts, updates and removals as canonical deltas in commit order', async () => {
    const id = await savePost();
    await PostModel.updateOne({ _id: id }, { $set: { verification: 'verified' }, $inc: { version: 1 } });
    await expect.poll(summary).toHaveLength(2);
    await PostModel.deleteOne({ _id: id });
    await expect.poll(summary).toHaveLength(3);

    expect(summary().at(-1)).toEqual(['post-removed', id]);
    expect(published[1]).toMatchObject({ entity: 'post', record: { id, version: 2, verification: 'verified' } });
    for (const delta of published) expect(deltaSchema.parse(delta)).toEqual(delta);
    expect(JSON.stringify(published)).not.toContain('clientRequestId');
  });

  it('never publishes a record that breaks the contract', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    await PostModel.collection.insertOne({ caption: 'written by something else' });
    const id = await savePost();
    await expect.poll(summary).toEqual([['post', id, 1]]);
    expect(log).toHaveBeenCalledOnce();
  });

  it('sends a burst in ordered batches of at most ten', async () => {
    const ids: string[] = [];
    publish.mockImplementation(async (deltas) => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      published.push(...deltas);
    });
    for (let index = 0; index < 35; index += 1) ids.push(await savePost());
    await expect.poll(() => published.length, { timeout: 5_000 }).toBe(35);
    expect(summary().map(([, id]) => id)).toEqual(ids);
    expect(publish.mock.calls.length).toBeLessThan(35);
    expect(Math.max(...publish.mock.calls.map(([deltas]) => deltas.length))).toBeLessThanOrEqual(10);
  });

  it('tries again when publishing fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    publish.mockRejectedValueOnce(new Error('network'));
    await PetitionModel.create({ _id: 'p', title: 'Demo', description: 'Demo', goal: 1, isDemo: true });
    await expect.poll(summary, { timeout: 3_000 }).toEqual([['petition', 'p', 1]]);
  });
});
