import { transact } from './database.ts';
import { OperationSchema } from './queue.schema.ts';
import type { Operation } from './queue.schema.ts';

export async function addOperation(operation: Operation): Promise<void> {
  const record = OperationSchema.parse(operation);
  await transact('readwrite', (store) => store.add(record));
}

/**
 * Saves a new state, but only while the operation is still queued. Returns false if it was
 * already settled, for example by a realtime event or by another tab.
 */
export async function updateOperation(operation: Operation): Promise<boolean> {
  const record = OperationSchema.parse(operation);
  let isQueued = false;

  await transact('readwrite', (store) => {
    const existing = store.getKey([record.ownerUid, record.clientRequestId]);
    existing.onsuccess = () => {
      isQueued = existing.result !== undefined;
      if (isQueued) store.put(record);
    };
  });
  return isQueued;
}

export async function removeOperations(ownerUid: string, clientRequestIds: readonly string[]): Promise<void> {
  await transact('readwrite', (store) => {
    for (const id of clientRequestIds) store.delete([ownerUid, id]);
  });
}

/** The operations of one user, oldest first. Records that fail validation are left out. */
export async function listOperations(ownerUid: string): Promise<Operation[]> {
  let records: unknown[] = [];

  await transact('readonly', (store) => {
    // An array sorts after every string, so this range holds exactly the keys of this owner.
    const request = store.getAll(IDBKeyRange.bound([ownerUid], [ownerUid, []]));
    request.onsuccess = () => {
      records = request.result;
    };
  });

  return records
    .flatMap((record) => OperationSchema.safeParse(record).data ?? [])
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
