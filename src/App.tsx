import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import {
  createBookmark,
  createHighlight,
  deleteBookmark,
  deleteHighlight,
  fetchAllUserHighlights,
  fetchBookmarks,
  fetchBooks,
  fetchHighlights,
  fetchReadingStreak,
  recordReadingDay,
  updateBookProgress,
  updateHighlight,
} from './lib/database';
import type { BookmarkRecord, BookRecord, HighlightColor, HighlightRecord } from './types';
import { AuthScreen } from './components/AuthScreen';
import { LibraryScreen } from './components/LibraryScreen';
import { EpubReader } from './components/EpubReader';
import { PdfReader } from './components/PdfReader';
import { HighlightsDrawer } from './components/HighlightsDrawer';
import { AllNotesModal } from './components/AllNotesModal';

export function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [books, setBooks] = useState<BookRecord[]>([]);
  const [allHighlights, setAllHighlights] = useState<HighlightRecord[]>([]);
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
    const [fetchedBooks, fetchedHighlights, streak] = await Promise.all([
      fetchBooks(user.id),
      fetchAllUserHighlights(user.id),
      fetchReadingStreak(user.id).catch(() => 0),
    ]);
    setBooks(fetchedBooks);
    setAllHighlights(fetchedHighlights);
    setReadingStreak(streak);

    const counts: Record<string, number> = {};
    for (const h of fetchedHighlights) {
      counts[h.book_id] = (counts[h.book_id] || 0) + 1;
    }
    setHighlightCounts(counts);
  }, [user]);

  useEffect(() => {
    if (user) {
      refreshLibrary();
    } else {
      setBooks([]);
      setActiveBook(null);
      setActiveFileData(null);
    }
  }, [user, refreshLibrary]);

  const handleOpenBook = async (book: BookRecord, data: ArrayBuffer) => {
    if (user) {
      recordReadingDay(user.id).catch(() => {});
    }
    const [hls, bms] = await Promise.all([
      fetchHighlights(book.id),
      fetchBookmarks(book.id).catch(() => [] as BookmarkRecord[]),
    ]);
    setActiveHighlights(hls);
    setActiveBookmarks(bms);
    setActiveBook(book);
    setActiveFileData(data);
    setDrawerBook(book);
  };

  const handleOpenBookHighlightsFromLibrary = async (book: BookRecord) => {
    const hls = await fetchHighlights(book.id);
    setActiveHighlights(hls);
    setDrawerBook(book);
    setDrawerOpen(true);
  };

  const handleSaveProgress = useCallback(
    async (location: string, progress: number) => {
      if (!activeBook) return;
      await updateBookProgress(activeBook.id, location, progress);
      setBooks((prev) =>
        prev.map((b) =>
          b.id === activeBook.id ? { ...b, last_location: location, progress } : b
        )
      );
    },
    [activeBook]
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
    const created = await createHighlight({
      userId: user.id,
      bookId: activeBook.id,
      bookFingerprint: activeBook.fingerprint,
      ...params,
    });
    setActiveHighlights((prev) => [...prev, created]);
    setAllHighlights((prev) => [...prev, created]);
    setHighlightCounts((prev) => ({
      ...prev,
      [activeBook.id]: (prev[activeBook.id] || 0) + 1,
    }));
  };

  const handleUpdateHighlight = async (
    id: string,
    updates: { note?: string; color?: HighlightColor; tags?: string[] }
  ) => {
    const updated = await updateHighlight(id, updates);
    setActiveHighlights((prev) => prev.map((h) => (h.id === id ? updated : h)));
    setAllHighlights((prev) => prev.map((h) => (h.id === id ? updated : h)));
  };

  const handleDeleteHighlight = async (id: string) => {
    await deleteHighlight(id);
    setActiveHighlights((prev) => prev.filter((h) => h.id !== id));
    setAllHighlights((prev) => prev.filter((h) => h.id !== id));
    if (drawerBook) {
      setHighlightCounts((prev) => ({
        ...prev,
        [drawerBook.id]: Math.max(0, (prev[drawerBook.id] || 1) - 1),
      }));
    }
  };

  const handleToggleBookmark = async (location: string, label: string) => {
    if (!user || !activeBook) return;
    const existing = activeBookmarks.find((b) => b.location === location);
    if (existing) {
      await deleteBookmark(existing.id);
      setActiveBookmarks((prev) => prev.filter((b) => b.id !== existing.id));
    } else {
      const created = await createBookmark({
        userId: user.id,
        bookId: activeBook.id,
        location,
        label,
      });
      setActiveBookmarks((prev) => [created, ...prev]);
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    await deleteBookmark(id);
    setActiveBookmarks((prev) => prev.filter((b) => b.id !== id));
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
