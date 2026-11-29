import { supabase } from './supabase';
import type {
  BookFormat,
  BookRecord,
  BookmarkRecord,
  HighlightColor,
  HighlightRecord,
} from '../types';

export async function fetchBooks(userId: string): Promise<BookRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('books')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as BookRecord[];
}

export async function upsertBook(params: {
  userId: string;
  fingerprint: string;
  title: string;
  author: string;
  format: BookFormat;
  driveFileId: string | null;
  coverUrl?: string | null;
  fileSize: number;
}): Promise<BookRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { data: existing } = await supabase
    .from('books')
    .select('*')
    .eq('user_id', params.userId)
    .eq('fingerprint', params.fingerprint)
    .maybeSingle();

  if (existing) {
    const { data: updated, error } = await supabase
      .from('books')
      .update({
        drive_file_id: params.driveFileId ?? existing.drive_file_id,
        title: existing.title || params.title,
        author: existing.author || params.author,
        cover_url: existing.cover_url || params.coverUrl || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single();
    if (error) throw error;
    return updated as BookRecord;
  }

  const { data, error } = await supabase
    .from('books')
    .insert({
      user_id: params.userId,
      fingerprint: params.fingerprint,
      title: params.title,
      author: params.author,
      format: params.format,
      drive_file_id: params.driveFileId,
      cover_url: params.coverUrl ?? null,
      file_size: params.fileSize,
    })
    .select()
    .single();

  if (error) throw error;
  return data as BookRecord;
}

export async function updateBookProgress(
  bookId: string,
  lastLocation: string,
  progress: number
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('books')
    .update({
      last_location: lastLocation,
      progress,
      updated_at: new Date().toISOString(),
    })
    .eq('id', bookId);

  if (error) throw error;
}

export async function deleteBookRecord(bookId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('books').delete().eq('id', bookId);
  if (error) throw error;
}

export async function fetchHighlights(bookId: string): Promise<HighlightRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('highlights')
    .select('*')
    .eq('book_id', bookId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as HighlightRecord[];
}

export async function fetchAllUserHighlights(userId: string): Promise<HighlightRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('highlights')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });

  if (error) throw error;
  return (data ?? []) as HighlightRecord[];
}

export async function createHighlight(params: {
  userId: string;
  bookId: string;
  bookFingerprint: string;
  selectedText: string;
  note: string;
  color: HighlightColor;
  tags?: string[];
  location: string;
  pageOrChapter: string;
}): Promise<HighlightRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { data, error } = await supabase
    .from('highlights')
    .insert({
      user_id: params.userId,
      book_id: params.bookId,
      book_fingerprint: params.bookFingerprint,
      selected_text: params.selectedText,
      note: params.note,
      color: params.color,
      tags: params.tags ?? [],
      location: params.location,
      page_or_chapter: params.pageOrChapter,
    })
    .select()
    .single();

  if (error) throw error;
  return data as HighlightRecord;
}

export async function updateHighlight(
  highlightId: string,
  updates: { note?: string; color?: HighlightColor; tags?: string[] }
): Promise<HighlightRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { data, error } = await supabase
    .from('highlights')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', highlightId)
    .select()
    .single();

  if (error) throw error;
  return data as HighlightRecord;
}

export async function deleteHighlight(highlightId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('highlights').delete().eq('id', highlightId);
  if (error) throw error;
}

export async function updateBookMetadata(
  bookId: string,
  updates: { title?: string; author?: string; cover_url?: string | null }
): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase
    .from('books')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', bookId);
  if (error) throw error;
}

export async function fetchBookmarks(bookId: string): Promise<BookmarkRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('bookmarks')
    .select('*')
    .eq('book_id', bookId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as BookmarkRecord[];
}

export async function fetchAllUserBookmarks(userId: string): Promise<BookmarkRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('bookmarks')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data ?? []) as BookmarkRecord[];
}

export async function createBookmark(params: {
  userId: string;
  bookId: string;
  location: string;
  label: string;
}): Promise<BookmarkRecord> {
  if (!supabase) {
    throw new Error('Supabase is not configured yet.');
  }

  const { data, error } = await supabase
    .from('bookmarks')
    .upsert(
      {
        user_id: params.userId,
        book_id: params.bookId,
        location: params.location,
        label: params.label,
      },
      { onConflict: 'user_id,book_id,location' }
    )
    .select()
    .single();

  if (error) throw error;
  return data as BookmarkRecord;
}

export async function deleteBookmark(bookmarkId: string): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('bookmarks').delete().eq('id', bookmarkId);
  if (error) throw error;
}

export async function recordReadingDay(userId: string): Promise<void> {
  if (!supabase) return;
  const today = new Date().toISOString().slice(0, 10);
  await supabase
    .from('reading_days')
    .upsert({ user_id: userId, read_date: today }, { onConflict: 'user_id,read_date' });
}

export async function fetchReadingStreak(userId: string): Promise<number> {
  if (!supabase) return 0;
  const { data, error } = await supabase
    .from('reading_days')
    .select('read_date')
    .eq('user_id', userId)
    .order('read_date', { ascending: false })
    .limit(365);

  if (error || !data || data.length === 0) return 0;

  const dates = new Set(data.map((r) => String(r.read_date)));
  const today = new Date();
  const todayStr = today.toISOString().slice(0, 10);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);

  if (!dates.has(todayStr) && !dates.has(yesterdayStr)) {
    return 0;
  }

  let streak = 0;
  const cursor = new Date(dates.has(todayStr) ? today : yesterday);
  while (dates.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
