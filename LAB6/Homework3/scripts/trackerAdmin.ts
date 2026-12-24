import type { Firestore } from 'firebase-admin/firestore';

import { COLLECTION_NAMES, collectionSchemas, TRACKER_PATH, type CollectionName } from '../src/data/collections.ts';
import type { TrackerRecords } from '../src/data/demoFixtures.ts';
import { supersedes, type VersionedRecord } from '../src/domain/canonical.ts';

/**
 * Validates and writes records in one transaction, so a result and its table
 * appear together. A record never replaces a newer version of itself.
 * Returns the number of records written.
 */
export async function publishRecords(db: Firestore, records: Partial<TrackerRecords>): Promise<number> {
  const entries = COLLECTION_NAMES.flatMap((name) =>
    (records[name] ?? []).map((record) => {
      const valid: VersionedRecord = collectionSchemas[name].parse(record);
      return { name, valid, ref: db.doc(`${TRACKER_PATH}/${name}/${valid.id}`) };
    }),
  );
  if (entries.length === 0) return 0;

  return db.runTransaction(async (transaction) => {
    const snapshots = await transaction.getAll(...entries.map((entry) => entry.ref));
    const newer = entries.filter((entry, index) => {
      const stored = snapshots[index]?.data();
      if (!stored) return true;
      const current = collectionSchemas[entry.name].safeParse(stored);
      return !current.success || supersedes<VersionedRecord>(entry.valid, current.data);
    });
    newer.forEach((entry) => transaction.set(entry.ref, { ...entry.valid }));
    return newer.length;
  });
}

/** Deletes the dashboard's own three collections and nothing else. */
export async function clearRecords(db: Firestore): Promise<void> {
  await Promise.all(COLLECTION_NAMES.map((name: CollectionName) => db.recursiveDelete(db.collection(`${TRACKER_PATH}/${name}`))));
}
