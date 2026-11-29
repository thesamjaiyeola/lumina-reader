import { openDB } from 'idb';
import { supabase } from './supabase';
import type {
  BookRecord,
  BookmarkRecord,
  HighlightColor,
  HighlightRecord,
} from '../types';

const DB_NAME = 'lumina-reader-offline';
const SNAPSHOT_STORE = 'snapshots';
const QUEUE_STORE = 'sync_queue';

export interface OfflineSnapshot {
  userId: string;
  books: BookRecord[];
  highlights: HighlightRecord[];
  bookmarks: BookmarkRecord[];
  readingStreak: number;
  updatedAt: string;
}

export type QueuedMutation =
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'create_highlight';
      payload: HighlightRecord;
    }
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'update_highlight';
      payload: {
        highlightId: string;
        updates: { note?: string; color?: HighlightColor; tags?: string[] };
      };
    }
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'delete_highlight';
      payload: { highlightId: string };
    }
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'create_bookmark';
      payload: BookmarkRecord;
    }
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'delete_bookmark';
      payload: { bookmarkId: string };
    }
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'update_progress';
      payload: { bookId: string; lastLocation: string; progress: number };
    }
  | {
      id: string;
      userId: string;
      createdAt: number;
      type: 'record_reading_day';
      payload: { readDate: string };
    };

async function getOfflineDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
        db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'userId' });
      }
      if (!db.objectStoreNames.contains(QUEUE_STORE)) {
        const store = db.createObjectStore(QUEUE_STORE, { keyPath: 'id' });
        store.createIndex('by_user', 'userId');
      }
    },
  });
}

export async function saveOfflineSnapshot(snapshot: OfflineSnapshot): Promise<void> {
  const db = await getOfflineDb();
  await db.put(SNAPSHOT_STORE, snapshot);
}

export async function loadOfflineSnapshot(
  userId: string
): Promise<OfflineSnapshot | undefined> {
  const db = await getOfflineDb();
  return db.get(SNAPSHOT_STORE, userId);
}

export async function enqueueMutation(
  mutation: Omit<QueuedMutation, 'id' | 'createdAt'>
): Promise<void> {
  const db = await getOfflineDb();
  const entry: QueuedMutation = {
    ...mutation,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  } as QueuedMutation;
  await db.put(QUEUE_STORE, entry);
}

export async function getPendingQueueCount(userId: string): Promise<number> {
  const db = await getOfflineDb();
  const all = (await db.getAllFromIndex(QUEUE_STORE, 'by_user', userId)) as QueuedMutation[];
  return all.length;
}

export async function flushSyncQueue(userId: string): Promise<{
  synced: number;
  remaining: number;
}> {
  if (!supabase || !navigator.onLine) {
    const remaining = await getPendingQueueCount(userId);
    return { synced: 0, remaining };
  }

  const db = await getOfflineDb();
  const items = ((await db.getAllFromIndex(
    QUEUE_STORE,
    'by_user',
    userId
  )) as QueuedMutation[]).sort((a, b) => a.createdAt - b.createdAt);

  let synced = 0;

  for (const item of items) {
    try {
      if (item.type === 'create_highlight') {
        const h = item.payload;
        const { error } = await supabase.from('highlights').upsert(
          {
            id: h.id,
            user_id: h.user_id,
            book_id: h.book_id,
            book_fingerprint: h.book_fingerprint,
            selected_text: h.selected_text,
            note: h.note,
            color: h.color,
            tags: h.tags ?? [],
            location: h.location,
            page_or_chapter: h.page_or_chapter,
            created_at: h.created_at,
            updated_at: h.updated_at,
          },
          { onConflict: 'id' }
        );
        if (error) throw error;
      } else if (item.type === 'update_highlight') {
        const { error } = await supabase
          .from('highlights')
          .update({
            ...item.payload.updates,
            updated_at: new Date().toISOString(),
          })
          .eq('id', item.payload.highlightId);
        if (error) throw error;
      } else if (item.type === 'delete_highlight') {
        const { error } = await supabase
          .from('highlights')
          .delete()
          .eq('id', item.payload.highlightId);
        if (error) throw error;
      } else if (item.type === 'create_bookmark') {
        const b = item.payload;
        const { error } = await supabase.from('bookmarks').upsert(
          {
            id: b.id,
            user_id: b.user_id,
            book_id: b.book_id,
            location: b.location,
            label: b.label,
            created_at: b.created_at,
          },
          { onConflict: 'user_id,book_id,location' }
        );
        if (error) throw error;
      } else if (item.type === 'delete_bookmark') {
        const { error } = await supabase
          .from('bookmarks')
          .delete()
          .eq('id', item.payload.bookmarkId);
        if (error) throw error;
      } else if (item.type === 'update_progress') {
        const { error } = await supabase
          .from('books')
          .update({
            last_location: item.payload.lastLocation,
            progress: item.payload.progress,
            updated_at: new Date().toISOString(),
          })
          .eq('id', item.payload.bookId);
        if (error) throw error;
      } else if (item.type === 'record_reading_day') {
        const { error } = await supabase
          .from('reading_days')
          .upsert(
            { user_id: userId, read_date: item.payload.readDate },
            { onConflict: 'user_id,read_date' }
          );
        if (error) throw error;
      }

      await db.delete(QUEUE_STORE, item.id);
      synced += 1;
    } catch {
      // Stop on network/transient error and retry next time online
      break;
    }
  }

  const remaining = await getPendingQueueCount(userId);
  return { synced, remaining };
}
