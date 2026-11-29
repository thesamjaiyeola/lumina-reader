import { openDB } from 'idb';

const DB_NAME = 'lumina-reader-cache';
const STORE_NAME = 'book-files';

async function getDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    },
  });
}

export async function cacheBookFile(fingerprint: string, data: ArrayBuffer): Promise<void> {
  const db = await getDb();
  await db.put(STORE_NAME, data, fingerprint);
}

export async function getCachedBookFile(fingerprint: string): Promise<ArrayBuffer | undefined> {
  const db = await getDb();
  return db.get(STORE_NAME, fingerprint);
}

export async function removeCachedBookFile(fingerprint: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, fingerprint);
}
