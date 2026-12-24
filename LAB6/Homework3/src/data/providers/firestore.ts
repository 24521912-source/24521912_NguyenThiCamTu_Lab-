import { getApps, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, getFirestore, onSnapshot, type Firestore } from 'firebase/firestore';
import { z } from 'zod';

import { COLLECTION_NAMES, TRACKER_PATH, type CollectionName } from '../collections.ts';
import type { TrackerSource } from '../realtimeRepository.ts';

const setting = z.string().trim().min(1);

const liveEnvSchema = z.object({
  VITE_FIREBASE_API_KEY: setting,
  VITE_FIREBASE_AUTH_DOMAIN: setting,
  VITE_FIREBASE_PROJECT_ID: setting,
  VITE_FIREBASE_APP_ID: setting,
});

const EMULATOR_PROJECT_ID = 'demo-man-dan-fc';

export function createFirestoreSource(db: Firestore, kind: 'emulator' | 'live'): TrackerSource {
  return {
    kind,
    subscribe(listener) {
      const synced = new Map<CollectionName, boolean>();
      let hasEnded = false;

      listener.onStatus('loading');

      const unsubscribers = COLLECTION_NAMES.map((name) =>
        onSnapshot(
          collection(db, TRACKER_PATH, name),
          // Metadata changes report losing and regaining the server connection.
          { includeMetadataChanges: true },
          (snapshot) => {
            if (hasEnded) return;

            const changes = snapshot.docChanges();
            if (changes.length > 0) {
              listener.onDelta({
                collection: name,
                changed: changes
                  .filter((change) => change.type !== 'removed')
                  .map(({ doc }) => ({ id: doc.id, data: { ...doc.data(), id: doc.id } })),
                removedIds: changes.filter((change) => change.type === 'removed').map(({ doc }) => doc.id),
              });
            }

            synced.set(name, !snapshot.metadata.fromCache);
            if ([...synced.values()].includes(false)) listener.onStatus('disconnected');
            else if (synced.size === COLLECTION_NAMES.length) listener.onStatus('connected');
          },
          () => {
            if (hasEnded) return;
            // Firestore ends a failed listener for good, so end the other two as well.
            stop();
            listener.onStatus('error');
          },
        ),
      );

      function stop() {
        hasEnded = true;
        unsubscribers.forEach((unsubscribe) => unsubscribe());
      }

      return stop;
    },
  };
}

/** Reads the Vite settings and opens one Firebase app for the page. */
export function connectFirestoreSource(env: ImportMetaEnv): TrackerSource {
  const emulator = z.string().regex(/^[\w.-]+:\d+$/).safeParse(env.VITE_FIRESTORE_EMULATOR);
  const existingApp = getApps()[0];

  if (emulator.success) {
    const db = getFirestore(existingApp ?? initializeApp({ projectId: EMULATOR_PROJECT_ID }));
    const [host = '', port] = emulator.data.split(':');
    if (!existingApp) connectFirestoreEmulator(db, host, Number(port));
    return createFirestoreSource(db, 'emulator');
  }

  const config = liveEnvSchema.safeParse(env);
  if (!config.success) {
    const names = config.error.issues.map((issue) => issue.path.join('.')).join(', ');
    throw new Error(`Firestore is selected but these settings are missing: ${names}`);
  }

  const app =
    existingApp ??
    initializeApp({
      apiKey: config.data.VITE_FIREBASE_API_KEY,
      authDomain: config.data.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: config.data.VITE_FIREBASE_PROJECT_ID,
      appId: config.data.VITE_FIREBASE_APP_ID,
    });
  return createFirestoreSource(getFirestore(app), 'live');
}
