import 'fake-indexeddb/auto';
import { beforeEach, expect, it, vi } from 'vitest';

import { transact } from '../../src/client/offline/database.ts';
import type { Operation } from '../../src/client/offline/queue.schema.ts';
import {
  addOperation,
  listOperations,
  removeOperations,
  updateOperation,
} from '../../src/client/offline/queue.ts';
import { makeOperation, uuid } from './fixtures.ts';

beforeEach(() => transact('readwrite', (store) => store.clear()));

it('stores every field and lists the oldest operation first', async () => {
  const [first, second] = [makeOperation(1), makeOperation(2, { state: 'retryable', attempts: 3, lastError: 'Down' })];
  await addOperation(second);
  await addOperation(first);

  expect(await listOperations('alice')).toEqual([first, second]);
});

it('is still there for a new module instance, as after a reload', async () => {
  await addOperation(makeOperation(1));

  vi.resetModules();
  const reloaded = await import('../../src/client/offline/queue.ts');
  expect(await reloaded.listOperations('alice')).toEqual([makeOperation(1)]);
});

it('keeps the operations of different users apart', async () => {
  const bob = makeOperation(1, { ownerUid: 'bob' });
  await addOperation(makeOperation(1));
  await addOperation(bob);
  // One user ID being the prefix of another must not matter.
  await addOperation(makeOperation(1, { ownerUid: 'alice2' }));

  expect(await listOperations('alice')).toEqual([makeOperation(1)]);
  await removeOperations('alice', [uuid(1)]);
  expect(await listOperations('alice')).toEqual([]);
  expect(await listOperations('bob')).toEqual([bob]);
});

it('refuses records with a token or any other unknown field', async () => {
  const withToken = { ...makeOperation(1), token: 'secret' } as Operation;

  await expect(addOperation(withToken)).rejects.toThrow();
  expect(await listOperations('alice')).toEqual([]);
});

it('refuses to overwrite an existing request ID', async () => {
  await addOperation(makeOperation(1));

  await expect(addOperation(makeOperation(1, { payload: { content: 'Other' } }))).rejects.toThrow();
  expect(await listOperations('alice')).toEqual([makeOperation(1)]);
});

it('updates a queued operation but never brings back a removed one', async () => {
  const failed = makeOperation(1, { state: 'failed', attempts: 1, lastError: 'Refused' });
  await addOperation(makeOperation(1));

  expect(await updateOperation(failed)).toBe(true);
  expect(await listOperations('alice')).toEqual([failed]);

  await removeOperations('alice', [uuid(1)]);
  expect(await updateOperation(failed)).toBe(false);
  expect(await listOperations('alice')).toEqual([]);
});

it('leaves out records it cannot read', async () => {
  await transact('readwrite', (store) => store.put({ ownerUid: 'alice', clientRequestId: uuid(7), old: true }));
  await addOperation(makeOperation(1));

  expect(await listOperations('alice')).toEqual([makeOperation(1)]);
});
