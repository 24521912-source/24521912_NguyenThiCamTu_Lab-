import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getFirestore as getAdminFirestore } from 'firebase-admin/firestore';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { clearRecords, publishRecords } from '../../scripts/trackerAdmin.ts';
import { TRACKER_PATH } from '../../src/data/collections.ts';
import { demoRecords, demoUpdates } from '../../src/data/demoFixtures.ts';
import { createFirestoreSource } from '../../src/data/providers/firestore.ts';
import type { ConnectionStatus, RecordDelta } from '../../src/data/realtimeRepository.ts';

const PROJECT_ID = 'demo-man-dan-fc';
const [host = '127.0.0.1', port = '8085'] = (process.env.FIRESTORE_EMULATOR_HOST ?? '').split(':');

const adminDb = getAdminFirestore(initializeAdminApp({ projectId: PROJECT_ID }));
const apps: FirebaseApp[] = [];

/** Each client has its own app, connection and cache, like a separate browser. */
function openClient(userId?: string): Firestore {
  const app = initializeApp({ projectId: PROJECT_ID }, `client-${apps.length}`);
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port), userId ? { mockUserToken: { sub: userId } } : {});
  return db;
}

function watch(db: Firestore) {
  const statuses: ConnectionStatus[] = [];
  const deltas: RecordDelta[] = [];
  const stop = createFirestoreSource(db, 'emulator').subscribe({
    onDelta: (delta) => deltas.push(delta),
    onStatus: (status) => statuses.push(status),
  });
  const changedIds = () => deltas.flatMap((delta) => delta.changed.map(({ id }) => id));
  return { statuses, deltas, changedIds, stop };
}

const [loss, correction] = demoUpdates;

beforeEach(async () => {
  await clearRecords(adminDb);
  await publishRecords(adminDb, demoRecords);
});

afterAll(async () => {
  await Promise.all(apps.map((app) => deleteApp(app)));
});

describe('realtime delivery', () => {
  it('sends one published update to two independent clients as a delta', async () => {
    const clients = [watch(openClient()), watch(openClient())];
    await vi.waitFor(() => clients.forEach(({ statuses }) => expect(statuses.at(-1)).toBe('connected')), 10_000);
    clients.forEach(({ deltas }) => (deltas.length = 0));

    await publishRecords(adminDb, loss!.records);

    await vi.waitFor(() => {
      for (const client of clients) {
        expect(client.changedIds().sort()).toEqual(['after-round-13', 'round-13', 'story-4']);
      }
    }, 10_000);
    clients.forEach(({ stop }) => stop());
  });

  it('reports deleted records and stops after unsubscribe', async () => {
    const client = watch(openClient());
    await vi.waitFor(() => expect(client.statuses.at(-1)).toBe('connected'), 10_000);

    await adminDb.doc(`${TRACKER_PATH}/reactions/story-1`).delete();
    await vi.waitFor(() => expect(client.deltas.at(-1)?.removedIds).toEqual(['story-1']), 10_000);

    client.stop();
    const received = client.deltas.length;
    await publishRecords(adminDb, loss!.records);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(client.deltas).toHaveLength(received);
  });
});

describe('owner publishing', () => {
  it('does not replace a correction with an older version', async () => {
    expect(await publishRecords(adminDb, correction!.records)).toBe(3);
    // Only the story is new here: its match and table already have a higher version.
    expect(await publishRecords(adminDb, loss!.records)).toBe(1);

    const stored = await adminDb.doc(`${TRACKER_PATH}/matches/round-13`).get();
    expect(stored.data()).toMatchObject({ version: 3, homeScore: 0 });
  });

  it('writes nothing when one record is invalid', async () => {
    const [match] = loss!.records.matches;
    await expect(
      publishRecords(adminDb, { reactions: loss!.records.reactions, matches: [{ ...match!, homeScore: -1 }] }),
    ).rejects.toThrow();
    expect((await adminDb.doc(`${TRACKER_PATH}/reactions/story-4`).get()).exists).toBe(false);
  });
});

describe('security rules', () => {
  it.each([
    ['an anonymous client', undefined],
    ['a signed-in client', 'some-user'],
  ])('let %s read but not create, change or delete', async (_name, userId) => {
    const db = openClient(userId);
    const matches = collection(db, TRACKER_PATH, 'matches');
    const denied = { code: 'permission-denied' };

    expect((await getDocs(matches)).size).toBe(demoRecords.matches.length);
    await expect(setDoc(doc(matches, 'new'), { id: 'new' })).rejects.toMatchObject(denied);
    await expect(setDoc(doc(matches, 'round-12'), { awayScore: 9 }, { merge: true })).rejects.toMatchObject(denied);
    await expect(deleteDoc(doc(matches, 'round-12'))).rejects.toMatchObject(denied);
  });

  it('deny reads outside the dashboard collections', async () => {
    const db = openClient();
    await expect(getDocs(collection(db, 'users'))).rejects.toMatchObject({ code: 'permission-denied' });
    await expect(getDocs(collection(db, TRACKER_PATH, 'drafts'))).rejects.toMatchObject({ code: 'permission-denied' });
  });
});
