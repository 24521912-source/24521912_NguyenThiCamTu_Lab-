const DATABASE = 'advanced1-offline';
const STORE = 'operations';

let connection: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => {
      // The owner comes first in the key, so one user's records form one key range.
      request.result.createObjectStore(STORE, { keyPath: ['ownerUid', 'clientRequestId'] });
    };
    request.onsuccess = () => {
      const database = request.result;
      const forget = () => {
        database.close();
        connection = null;
      };
      database.onversionchange = forget;
      database.onclose = forget;
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

/** Resolves when the transaction is committed, not when its requests have merely succeeded. */
export async function transact(mode: IDBTransactionMode, run: (store: IDBObjectStore) => void): Promise<void> {
  const database = await openDatabase();

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE, mode, { durability: 'strict' });
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
    run(transaction.objectStore(STORE));
  });
}
