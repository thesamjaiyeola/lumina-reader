import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import {
  createBookmark,
  createHighlight,
  deleteBookmark,
  deleteHighlight,
  fetchAllUserBookmarks,
  fetchAllUserHighlights,
  fetchBooks,
  fetchReadingStreak,
  recordReadingDay,
  updateBookProgress,
  updateHighlight,
} from './lib/database';
import {
  enqueueMutation,
  flushSyncQueue,
  getPendingQueueCount,
  loadOfflineSnapshot,
  saveOfflineSnapshot,
} from './lib/offlineSync';
import type {
  BookmarkRecord,
  BookRecord,
  HighlightColor,
  HighlightRecord,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { EpubReader } from './components/EpubReader';
import { PdfReader } from './components/PdfReader';
import { HighlightsDrawer } from './components/HighlightsDrawer';
import { AllNotesModal } from './components/AllNotesModal';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const [books, setBooks] = useState<BookRecord[]>([]);
  const [allHighlights, setAllHighlights] = useState<HighlightRecord[]>([]);
  const [allBookmarks, setAllBookmarks] = useState<BookmarkRecord[]>([]);
  const [highlightCounts, setHighlightCounts] = useState<Record<string, number>>({});
  const [readingStreak, setReadingStreak] = useState(0);

  const [activeBook, setActiveBook] = useState<BookRecord | null>(null);
  const [activeFileData, setActiveFileData] = useState<ArrayBuffer | null>(null);
  const [activeHighlights, setActiveHighlights] = useState<HighlightRecord[]>([]);
  const [activeBookmarks, setActiveBookmarks] = useState<BookmarkRecord[]>([]);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [allNotesOpen, setAllNotesOpen] = useState(false);
  const [drawerBook, setDrawerBook] = useState<BookRecord | null>(null);
  const [jumpTarget, setJumpTarget] = useState<HighlightRecord | null>(null);

  const snapshotRef = useRef({
    books: [] as BookRecord[],
    highlights: [] as HighlightRecord[],
    bookmarks: [] as BookmarkRecord[],
    readingStreak: 0,
  });

  useEffect(() => {
    snapshotRef.current = {
      books,
      highlights: allHighlights,
      bookmarks: allBookmarks,
      readingStreak,
    };
  }, [books, allHighlights, allBookmarks, readingStreak]);

  const persistSnapshot = useCallback(
    async (
      nextBooks: BookRecord[],
      nextHighlights: HighlightRecord[],
      nextBookmarks: BookmarkRecord[],
      nextStreak: number
    ) => {
      if (!user) return;
      await saveOfflineSnapshot({
        userId: user.id,
        books: nextBooks,
        highlights: nextHighlights,
        bookmarks: nextBookmarks,
        readingStreak: nextStreak,
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    },
    [user]
  );

  const computeCounts = (hls: HighlightRecord[]) => {
    const counts: Record<string, number> = {};
    for (const h of hls) {
      counts[h.book_id] = (counts[h.book_id] || 0) + 1;
    }
    return counts;
  };

  useEffect(() => {
    if (!supabase) {
      setAuthReady(true);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthReady(true);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const refreshLibrary = useCallback(async () => {
    if (!user) return;

    // 1. Load cached snapshot immediately so offline startup is instant
    const cached = await loadOfflineSnapshot(user.id).catch(() => undefined);
    if (cached) {
      setBooks(cached.books);
      setAllHighlights(cached.highlights);
      setAllBookmarks(cached.bookmarks);
      setHighlightCounts(computeCounts(cached.highlights));
      setReadingStreak(cached.readingStreak);
    }

    const pending = await getPendingQueueCount(user.id).catch(() => 0);
    setPendingSyncCount(pending);

    if (!navigator.onLine) return;

    // 2. Flush any offline changes to Supabase first, then fetch latest
    setIsSyncing(true);
    try {
      await flushSyncQueue(user.id);
      const remaining = await getPendingQueueCount(user.id).catch(() => 0);
      setPendingSyncCount(remaining);

      const [fetchedBooks, fetchedHighlights, fetchedBookmarks, streak] = await Promise.all([
        fetchBooks(user.id),
        fetchAllUserHighlights(user.id),
        fetchAllUserBookmarks(user.id).catch(() => [] as BookmarkRecord[]),
        fetchReadingStreak(user.id).catch(() => 0),
      ]);

      setBooks(fetchedBooks);
      setAllHighlights(fetchedHighlights);
      setAllBookmarks(fetchedBookmarks);
      setHighlightCounts(computeCounts(fetchedHighlights));
      setReadingStreak(streak);

      await persistSnapshot(fetchedBooks, fetchedHighlights, fetchedBookmarks, streak);
    } catch {
      // Offline or transient network error — keep using cached snapshot
    } finally {
      setIsSyncing(false);
    }
  }, [user, persistSnapshot]);

  // Listen to browser online/offline transitions
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (user) refreshLibrary();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [user, refreshLibrary]);

  useEffect(() => {
    if (user) {
      refreshLibrary();
    } else {
      setBooks([]);
      setAllHighlights([]);
      setAllBookmarks([]);
      setActiveBook(null);
      setActiveFileData(null);
    }
  }, [user, refreshLibrary]);

  const handleOpenBook = async (book: BookRecord, data: ArrayBuffer) => {
    if (user) {
      const today = new Date().toISOString().slice(0, 10);
      if (navigator.onLine) {
        recordReadingDay(user.id).catch(() =>
          enqueueMutation({
            userId: user.id,
            type: 'record_reading_day',
            payload: { readDate: today },
          })
        );
      } else {
        await enqueueMutation({
          userId: user.id,
          type: 'record_reading_day',
          payload: { readDate: today },
        });
        setPendingSyncCount(await getPendingQueueCount(user.id));
      }
    }

    const bookHighlights = allHighlights.filter((h) => h.book_id === book.id);
    const bookBookmarks = allBookmarks.filter((b) => b.book_id === book.id);
    setActiveHighlights(bookHighlights);
    setActiveBookmarks(bookBookmarks);
    setActiveBook(book);
    setActiveFileData(data);
    setDrawerBook(book);
  };

  const handleOpenBookHighlightsFromLibrary = async (book: BookRecord) => {
    const bookHighlights = allHighlights.filter((h) => h.book_id === book.id);
    setActiveHighlights(bookHighlights);
    setDrawerBook(book);
    setDrawerOpen(true);
  };

  const handleSaveProgress = useCallback(
    async (location: string, progress: number) => {
      if (!activeBook || !user) return;
      const now = new Date().toISOString();
      const nextBooks = snapshotRef.current.books.map((b) =>
        b.id === activeBook.id
          ? { ...b, last_location: location, progress, updated_at: now }
          : b
      );
      setBooks(nextBooks);
      await persistSnapshot(
        nextBooks,
        snapshotRef.current.highlights,
        snapshotRef.current.bookmarks,
        snapshotRef.current.readingStreak
      );

      if (navigator.onLine) {
        try {
          await updateBookProgress(activeBook.id, location, progress);
          return;
        } catch {
          // fall through to offline queue
        }
      }
      await enqueueMutation({
        userId: user.id,
        type: 'update_progress',
        payload: { bookId: activeBook.id, lastLocation: location, progress },
      });
      setPendingSyncCount(await getPendingQueueCount(user.id));
    },
    [activeBook, user, persistSnapshot]
  );

  const handleCreateHighlight = async (params: {
    selectedText: string;
    note: string;
    color: HighlightColor;
    tags: string[];
    location: string;
    pageOrChapter: string;
  }) => {
    if (!user || !activeBook) return;
    const now = new Date().toISOString();
    const optimistic: HighlightRecord = {
      id: crypto.randomUUID(),
      user_id: user.id,
      book_id: activeBook.id,
      book_fingerprint: activeBook.fingerprint,
      selected_text: params.selectedText,
      note: params.note,
      color: params.color,
      tags: params.tags,
      location: params.location,
      page_or_chapter: params.pageOrChapter,
      created_at: now,
      updated_at: now,
    };

    const nextActive = [...activeHighlights, optimistic];
    const nextAll = [...allHighlights, optimistic];
    setActiveHighlights(nextActive);
    setAllHighlights(nextAll);
    setHighlightCounts(computeCounts(nextAll));
    await persistSnapshot(books, nextAll, allBookmarks, readingStreak);

    if (navigator.onLine) {
      try {
        const created = await createHighlight({
          userId: user.id,
          bookId: activeBook.id,
          bookFingerprint: activeBook.fingerprint,
          ...params,
        });
        const replacedActive = nextActive.map((h) => (h.id === optimistic.id ? created : h));
        const replacedAll = nextAll.map((h) => (h.id === optimistic.id ? created : h));
        setActiveHighlights(replacedActive);
        setAllHighlights(replacedAll);
        await persistSnapshot(books, replacedAll, allBookmarks, readingStreak);
        return;
      } catch {
        // fall through to offline queue
      }
    }

    await enqueueMutation({
      userId: user.id,
      type: 'create_highlight',
      payload: optimistic,
    });
    setPendingSyncCount(await getPendingQueueCount(user.id));
  };

  const handleUpdateHighlight = async (
    id: string,
    updates: { note?: string; color?: HighlightColor; tags?: string[] }
  ) => {
    if (!user) return;
    const now = new Date().toISOString();
    const applyUpdate = (list: HighlightRecord[]) =>
      list.map((h) => (h.id === id ? { ...h, ...updates, updated_at: now } : h));

    const nextActive = applyUpdate(activeHighlights);
    const nextAll = applyUpdate(allHighlights);
    setActiveHighlights(nextActive);
    setAllHighlights(nextAll);
    await persistSnapshot(books, nextAll, allBookmarks, readingStreak);

    if (navigator.onLine) {
      try {
        await updateHighlight(id, updates);
        return;
      } catch {
        // fall through to offline queue
      }
    }

    await enqueueMutation({
      userId: user.id,
      type: 'update_highlight',
      payload: { highlightId: id, updates },
    });
    setPendingSyncCount(await getPendingQueueCount(user.id));
  };

  const handleDeleteHighlight = async (id: string) => {
    if (!user) return;
    const nextActive = activeHighlights.filter((h) => h.id !== id);
    const nextAll = allHighlights.filter((h) => h.id !== id);
    setActiveHighlights(nextActive);
    setAllHighlights(nextAll);
    setHighlightCounts(computeCounts(nextAll));
    await persistSnapshot(books, nextAll, allBookmarks, readingStreak);

    if (navigator.onLine) {
      try {
        await deleteHighlight(id);
        return;
      } catch {
        // fall through to offline queue
      }
    }

    await enqueueMutation({
      userId: user.id,
      type: 'delete_highlight',
      payload: { highlightId: id },
    });
    setPendingSyncCount(await getPendingQueueCount(user.id));
  };

  const handleToggleBookmark = async (location: string, label: string) => {
    if (!user || !activeBook) return;
    const existing = activeBookmarks.find((b) => b.location === location);

    if (existing) {
      const nextActive = activeBookmarks.filter((b) => b.id !== existing.id);
      const nextAll = allBookmarks.filter((b) => b.id !== existing.id);
      setActiveBookmarks(nextActive);
      setAllBookmarks(nextAll);
      await persistSnapshot(books, allHighlights, nextAll, readingStreak);

      if (navigator.onLine) {
        try {
          await deleteBookmark(existing.id);
          return;
        } catch {
          // fall through
        }
      }
      await enqueueMutation({
        userId: user.id,
        type: 'delete_bookmark',
        payload: { bookmarkId: existing.id },
      });
      setPendingSyncCount(await getPendingQueueCount(user.id));
      return;
    }

    const optimistic: BookmarkRecord = {
      id: crypto.randomUUID(),
      user_id: user.id,
      book_id: activeBook.id,
      location,
      label,
      created_at: new Date().toISOString(),
    };
    const nextActive = [optimistic, ...activeBookmarks];
    const nextAll = [optimistic, ...allBookmarks];
    setActiveBookmarks(nextActive);
    setAllBookmarks(nextAll);
    await persistSnapshot(books, allHighlights, nextAll, readingStreak);

    if (navigator.onLine) {
      try {
        const created = await createBookmark({
          userId: user.id,
          bookId: activeBook.id,
          location,
          label,
        });
        const replacedActive = nextActive.map((b) => (b.id === optimistic.id ? created : b));
        const replacedAll = nextAll.map((b) => (b.id === optimistic.id ? created : b));
        setActiveBookmarks(replacedActive);
        setAllBookmarks(replacedAll);
        await persistSnapshot(books, allHighlights, replacedAll, readingStreak);
        return;
      } catch {
        // fall through
      }
    }

    await enqueueMutation({
      userId: user.id,
      type: 'create_bookmark',
      payload: optimistic,
    });
    setPendingSyncCount(await getPendingQueueCount(user.id));
  };

  const handleDeleteBookmark = async (id: string) => {
    if (!user) return;
    const nextActive = activeBookmarks.filter((b) => b.id !== id);
    const nextAll = allBookmarks.filter((b) => b.id !== id);
    setActiveBookmarks(nextActive);
    setAllBookmarks(nextAll);
    await persistSnapshot(books, allHighlights, nextAll, readingStreak);

    if (navigator.onLine) {
      try {
        await deleteBookmark(id);
        return;
      } catch {
        // fall through
      }
    }

    await enqueueMutation({
      userId: user.id,
      type: 'delete_bookmark',
      payload: { bookmarkId: id },
    });
    setPendingSyncCount(await getPendingQueueCount(user.id));
  };

  if (!authReady) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading Lumina Reader...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <>
      {activeBook && activeFileData ? (
        activeBook.format === 'epub' ? (
          <EpubReader
            book={activeBook}
            fileData={activeFileData}
            highlights={activeHighlights}
            bookmarks={activeBookmarks}
            onBack={() => {
              setActiveBook(null);
              setActiveFileData(null);
              refreshLibrary();
            }}
            onSaveProgress={handleSaveProgress}
            onCreateHighlight={handleCreateHighlight}
            onToggleBookmark={handleToggleBookmark}
            onDeleteBookmark={handleDeleteBookmark}
            onOpenHighlights={() => {
              setDrawerBook(activeBook);
              setDrawerOpen(true);
            }}
            jumpTarget={jumpTarget}
            onClearJumpTarget={() => setJumpTarget(null)}
          />
        ) : (
          <PdfReader
            book={activeBook}
            fileData={activeFileData}
            highlights={activeHighlights}
            bookmarks={activeBookmarks}
            onBack={() => {
              setActiveBook(null);
              setActiveFileData(null);
              refreshLibrary();
            }}
            onSaveProgress={handleSaveProgress}
            onCreateHighlight={handleCreateHighlight}
            onToggleBookmark={handleToggleBookmark}
            onDeleteBookmark={handleDeleteBookmark}
            onOpenHighlights={() => {
              setDrawerBook(activeBook);
              setDrawerOpen(true);
            }}
            jumpTarget={jumpTarget}
            onClearJumpTarget={() => setJumpTarget(null)}
          />
        )
      ) : (
        <LibraryScreen
          user={user}
          books={books}
          highlightCounts={highlightCounts}
          totalHighlights={allHighlights.length}
          readingStreak={readingStreak}
          isOnline={isOnline}
          pendingSyncCount={pendingSyncCount}
          isSyncing={isSyncing}
          onRefresh={refreshLibrary}
          onOpenBook={handleOpenBook}
          onOpenBookHighlights={handleOpenBookHighlightsFromLibrary}
          onOpenAllNotes={() => setAllNotesOpen(true)}
        />
      )}

      <HighlightsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        bookTitle={drawerBook?.title || 'Book Highlights'}
        author={drawerBook?.author || ''}
        highlights={activeHighlights}
        onJumpToHighlight={(h) => {
          if (activeBook && drawerBook?.id === activeBook.id) {
            setJumpTarget(h);
          }
        }}
        onUpdateHighlight={handleUpdateHighlight}
        onDeleteHighlight={handleDeleteHighlight}
      />

      <AllNotesModal
        open={allNotesOpen}
        onClose={() => setAllNotesOpen(false)}
        books={books}
        highlights={allHighlights}
        onUpdateHighlight={handleUpdateHighlight}
        onDeleteHighlight={handleDeleteHighlight}
      />
    </>
  );
}

export default App;
