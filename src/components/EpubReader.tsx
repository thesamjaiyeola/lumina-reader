import { useEffect, useRef, useState } from 'react';
import ePub, { type Book, type NavItem, type Rendition } from 'epubjs';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Highlighter,
  List,
  Minus,
  Pause,
  Play,
  Plus,
  Search,
  Square,
  Sun,
  X,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type BookmarkRecord,
  type BookRecord,
  type HighlightColor,
  type HighlightRecord,
  type ReaderTheme,
} from '../types';
import { HighlightPopover } from './HighlightPopover';
import { BookmarksModal } from './BookmarksModal';
import { SearchModal, type SearchResultItem } from './SearchModal';

interface EpubReaderProps {
  book: BookRecord;
  fileData: ArrayBuffer;
  highlights: HighlightRecord[];
  bookmarks: BookmarkRecord[];
  onBack: () => void;
  onSaveProgress: (location: string, progress: number) => void;
  onCreateHighlight: (params: {
    selectedText: string;
    note: string;
    color: HighlightColor;
    tags: string[];
    location: string;
    pageOrChapter: string;
  }) => Promise<void>;
  onToggleBookmark: (location: string, label: string) => Promise<void>;
  onDeleteBookmark: (id: string) => Promise<void>;
  onOpenHighlights: () => void;
  jumpTarget: HighlightRecord | null;
  onClearJumpTarget: () => void;
}

const THEME_STYLES: Record<ReaderTheme, { bg: string; fg: string; label: string }> = {
  light: { bg: '#ffffff', fg: '#1e293b', label: 'Light' },
  sepia: { bg: '#f5ecd8', fg: '#3f2e1d', label: 'Sepia' },
  dark: { bg: '#0f172a', fg: '#e2e8f0', label: 'Dark' },
};

export function EpubReader({
  book,
  fileData,
  highlights,
  bookmarks,
  onBack,
  onSaveProgress,
  onCreateHighlight,
  onToggleBookmark,
  onDeleteBookmark,
  onOpenHighlights,
  jumpTarget,
  onClearJumpTarget,
}: EpubReaderProps) {
  const viewerRef = useRef<HTMLDivElement | null>(null);
  const renditionRef = useRef<Rendition | null>(null);
  const epubBookRef = useRef<Book | null>(null);
  const renderedCfisRef = useRef<Set<string>>(new Set());

  const [theme, setTheme] = useState<ReaderTheme>('dark');
  const [fontSize, setFontSize] = useState(105);
  const [toc, setToc] = useState<NavItem[]>([]);
  const [tocOpen, setTocOpen] = useState(false);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [currentChapter, setCurrentChapter] = useState('');
  const [currentCfi, setCurrentCfi] = useState(book.last_location || '');
  const [progressPct, setProgressPct] = useState(Math.round((book.progress || 0) * 100));
  const [ttsOpen, setTtsOpen] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [ttsRate, setTtsRate] = useState(1);
  const [ttsChunkIndex, setTtsChunkIndex] = useState(0);
  const [ttsTotalChunks, setTtsTotalChunks] = useState(0);
  const ttsChunksRef = useRef<string[]>([]);
  const ttsActiveRef = useRef(false);
  const [pendingSelection, setPendingSelection] = useState<{
    text: string;
    cfiRange: string;
  } | null>(null);

  useEffect(() => {
    if (!viewerRef.current) return;

    const epubBook = ePub(fileData.slice(0));
    epubBookRef.current = epubBook;

    const rendition = epubBook.renderTo(viewerRef.current, {
      width: '100%',
      height: '100%',
      spread: 'none',
      flow: 'paginated',
    });
    renditionRef.current = rendition;

    rendition.themes.register('light', {
      body: { background: '#ffffff', color: '#1e293b', 'line-height': '1.65' },
    });
    rendition.themes.register('sepia', {
      body: { background: '#f5ecd8', color: '#3f2e1d', 'line-height': '1.65' },
    });
    rendition.themes.register('dark', {
      body: { background: '#0f172a', color: '#e2e8f0', 'line-height': '1.65' },
    });
    rendition.themes.select(theme);
    rendition.themes.fontSize(`${fontSize}%`);

    // Tap-zone & swipe page turns inside the EPUB iframe
    rendition.hooks.content.register((contents: { document: Document; window: Window }) => {
      const doc = contents.document;
      let startX = 0;
      let startY = 0;
      let startTime = 0;

      doc.addEventListener('touchstart', (e: TouchEvent) => {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        startTime = Date.now();
      });

      doc.addEventListener('touchend', (e: TouchEvent) => {
        if (e.changedTouches.length !== 1) return;
        const sel = contents.window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        const dt = Date.now() - startTime;

        if (Math.abs(dx) > 50 && Math.abs(dy) < 45 && dt < 500) {
          if (dx < 0) rendition.next();
          else rendition.prev();
        }
      });

      doc.addEventListener('click', (e: MouseEvent) => {
        const sel = contents.window.getSelection();
        if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
        const target = e.target as HTMLElement | null;
        if (target?.closest('a')) return; // let links work normally
        const width = contents.window.innerWidth || doc.documentElement.clientWidth;
        if (!width) return;
        const relX = e.clientX / width;
        if (relX < 0.16) rendition.prev();
        else if (relX > 0.84) rendition.next();
      });
    });

    rendition.display(book.last_location || undefined);

    epubBook.loaded.navigation.then((nav) => {
      setToc(nav.toc || []);
    });

    epubBook.ready.then(() => {
      return epubBook.locations.generate(1200);
    });

    let progressTimer: number | undefined;
    rendition.on('relocated', (loc: { start: { cfi: string; href: string } }) => {
      const cfi = loc?.start?.cfi;
      if (!cfi) return;
      setCurrentCfi(cfi);
      const pct = epubBook.locations.length()
        ? epubBook.locations.percentageFromCfi(cfi)
        : 0;
      setProgressPct(Math.round(pct * 100));

      const matchedToc = epubBook.navigation?.toc?.find((item) =>
        loc.start.href?.includes(item.href.split('#')[0])
      );
      if (matchedToc) setCurrentChapter(matchedToc.label.trim());

      window.clearTimeout(progressTimer);
      progressTimer = window.setTimeout(() => {
        onSaveProgress(cfi, Number(pct.toFixed(4)));
      }, 800);
    });

    rendition.on('selected', (cfiRange: string, contents: { window: Window }) => {
      const sel = contents.window.getSelection();
      const text = sel?.toString().trim() || '';
      if (text.length > 0) {
        setPendingSelection({ text, cfiRange });
      }
    });

    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') rendition.next();
      if (e.key === 'ArrowLeft') rendition.prev();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(progressTimer);
      window.removeEventListener('keydown', handleKey);
      ttsActiveRef.current = false;
      window.speechSynthesis?.cancel();
      renderedCfisRef.current.clear();
      epubBook.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  // Apply theme & font size changes live
  useEffect(() => {
    if (!renditionRef.current) return;
    renditionRef.current.themes.select(theme);
    renditionRef.current.themes.fontSize(`${fontSize}%`);
  }, [theme, fontSize]);

  // Sync highlights onto EPUB rendition
  useEffect(() => {
    const rendition = renditionRef.current;
    if (!rendition) return;

    const currentCfis = new Set(highlights.map((h) => h.location));

    for (const cfi of renderedCfisRef.current) {
      if (!currentCfis.has(cfi)) {
        try {
          rendition.annotations.remove(cfi, 'highlight');
        } catch {
          // ignore
        }
        renderedCfisRef.current.delete(cfi);
      }
    }

    for (const h of highlights) {
      if (!renderedCfisRef.current.has(h.location)) {
        const fill = HIGHLIGHT_COLORS[h.color]?.epubFill ?? HIGHLIGHT_COLORS.yellow.epubFill;
        try {
          rendition.annotations.highlight(
            h.location,
            {},
            () => onOpenHighlights(),
            'lumina-hl',
            { fill, 'fill-opacity': '0.45', 'mix-blend-mode': 'multiply' }
          );
          renderedCfisRef.current.add(h.location);
        } catch {
          // ignore invalid CFI
        }
      }
    }
  }, [highlights, onOpenHighlights]);

  // Jump to highlight from drawer
  useEffect(() => {
    if (!jumpTarget || !renditionRef.current) return;
    renditionRef.current.display(jumpTarget.location);
    onClearJumpTarget();
  }, [jumpTarget, onClearJumpTarget]);

  const cycleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'sepia' : prev === 'sepia' ? 'light' : 'dark'));
  };

  const handleSaveHighlight = async (color: HighlightColor, note: string, tags: string[]) => {
    if (!pendingSelection) return;
    await onCreateHighlight({
      selectedText: pendingSelection.text,
      note,
      color,
      tags,
      location: pendingSelection.cfiRange,
      pageOrChapter: currentChapter || `${progressPct}%`,
    });
    setPendingSelection(null);
  };

  const handleSearchEpub = async (query: string): Promise<SearchResultItem[]> => {
    const epubBook = epubBookRef.current;
    if (!epubBook) return [];

    const spineItems = (epubBook.spine as unknown as {
      spineItems: Array<{
        href: string;
        load: (loader: unknown) => Promise<unknown>;
        find: (q: string) => Array<{ cfi: string; excerpt: string }>;
        unload: () => void;
      }>;
    }).spineItems;

    const results: SearchResultItem[] = [];
    const loader = epubBook.load.bind(epubBook);

    for (let i = 0; i < spineItems.length; i++) {
      const section = spineItems[i];
      try {
        await section.load(loader);
        const found = section.find(query) || [];
        const tocMatch = epubBook.navigation?.toc?.find((t) =>
          section.href.includes(t.href.split('#')[0])
        );
        const sectionLabel = tocMatch?.label?.trim() || `Section ${i + 1}`;
        for (const match of found) {
          results.push({
            id: `${i}-${match.cfi}`,
            label: sectionLabel,
            excerpt: match.excerpt.trim(),
            target: match.cfi,
          });
          if (results.length >= 40) break;
        }
        section.unload();
      } catch {
        // skip unreadable section
      }
      if (results.length >= 40) break;
    }

    return results;
  };

  const stopTts = () => {
    ttsActiveRef.current = false;
    setTtsPlaying(false);
    setTtsChunkIndex(0);
    window.speechSynthesis?.cancel();
  };

  const speakChunk = (index: number, rate: number) => {
    const chunks = ttsChunksRef.current;
    if (!ttsActiveRef.current || index >= chunks.length) {
      ttsActiveRef.current = false;
      setTtsPlaying(false);
      return;
    }
    setTtsChunkIndex(index);
    const utterance = new SpeechSynthesisUtterance(chunks[index]);
    utterance.rate = rate;
    utterance.onend = () => {
      if (ttsActiveRef.current) {
        speakChunk(index + 1, rate);
      }
    };
    utterance.onerror = () => {
      ttsActiveRef.current = false;
      setTtsPlaying(false);
    };
    window.speechSynthesis.speak(utterance);
  };

  const startTts = () => {
    if (!('speechSynthesis' in window)) return;
    const rendition = renditionRef.current;
    if (!rendition) return;

    const contentsList = rendition.getContents() as unknown as Array<{
      document?: Document;
    }>;
    const rawText = contentsList?.[0]?.document?.body?.innerText || '';
    const sentences = rawText
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (sentences.length === 0) return;

    // Group short sentences into ~200-char chunks for smooth mobile playback
    const chunks: string[] = [];
    let current = '';
    for (const s of sentences) {
      if ((current + ' ' + s).length > 220 && current) {
        chunks.push(current.trim());
        current = s;
      } else {
        current = current ? `${current} ${s}` : s;
      }
    }
    if (current.trim()) chunks.push(current.trim());

    window.speechSynthesis.cancel();
    ttsChunksRef.current = chunks;
    setTtsTotalChunks(chunks.length);
    ttsActiveRef.current = true;
    setTtsPlaying(true);
    setTtsOpen(true);
    speakChunk(0, ttsRate);
  };

  const toggleTtsPlayPause = () => {
    if (!('speechSynthesis' in window)) return;
    if (ttsPlaying) {
      ttsActiveRef.current = false;
      window.speechSynthesis.cancel();
      setTtsPlaying(false);
    } else if (ttsChunksRef.current.length > 0) {
      ttsActiveRef.current = true;
      setTtsPlaying(true);
      speakChunk(ttsChunkIndex, ttsRate);
    } else {
      startTts();
    }
  };

  const isBookmarked = Boolean(currentCfi && bookmarks.some((b) => b.location === currentCfi));

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden"
      style={{ backgroundColor: THEME_STYLES[theme].bg, color: THEME_STYLES[theme].fg }}
    >
      {/* Top Toolbar */}
      <header className="flex items-center justify-between border-b border-slate-700/30 bg-slate-950/90 px-2.5 py-2.5 text-slate-100 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-1.5">
          <button
            onClick={onBack}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Back to library"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold">{book.title}</h1>
            <p className="truncate text-[11px] text-slate-400">
              {currentChapter || 'Reading'} • {progressPct}%
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              if (ttsOpen) {
                stopTts();
                setTtsOpen(false);
              } else {
                startTts();
              }
            }}
            className={`rounded-xl p-2 transition ${
              ttsOpen
                ? 'bg-emerald-500/20 text-emerald-400'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Read Aloud (Text-to-Speech)"
          >
            <Headphones className="h-4 w-4" />
          </button>
          <button
            onClick={() => setSearchOpen(true)}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Search in book"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              if (currentCfi) {
                onToggleBookmark(currentCfi, `${currentChapter || 'Page'} (${progressPct}%)`);
              }
            }}
            className={`rounded-xl p-2 transition ${
              isBookmarked
                ? 'bg-amber-500/20 text-amber-400'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark this page'}
          >
            <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-amber-400' : ''}`} />
          </button>
          <button
            onClick={() => setBookmarksOpen(true)}
            className="rounded-xl px-1.5 py-1.5 text-xs font-medium text-amber-300 hover:bg-slate-800"
            title="All bookmarks"
          >
            {bookmarks.length}
          </button>
          <button
            onClick={() => setTocOpen(true)}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Chapters"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            onClick={() => setFontSize((s) => Math.max(75, s - 10))}
            className="hidden rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white sm:inline-flex"
            title="Decrease font size"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            onClick={() => setFontSize((s) => Math.min(180, s + 10))}
            className="hidden rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white sm:inline-flex"
            title="Increase font size"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            onClick={cycleTheme}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title={`Theme: ${THEME_STYLES[theme].label}`}
          >
            <Sun className="h-4 w-4" />
          </button>
          <button
            onClick={onOpenHighlights}
            className="relative inline-flex items-center gap-1.5 rounded-xl bg-indigo-600/90 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Highlighter className="h-3.5 w-3.5" />
            <span>{highlights.length}</span>
          </button>
        </div>
      </header>

      {/* EPUB Viewport */}
      <div className="relative flex-1 overflow-hidden">
        <div ref={viewerRef} className="h-full w-full" />

        <button
          onClick={() => renditionRef.current?.prev()}
          className="absolute top-1/2 left-1.5 -translate-y-1/2 rounded-full bg-slate-900/50 p-2 text-slate-200 backdrop-blur-xs hover:bg-slate-900/80"
          aria-label="Previous page"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={() => renditionRef.current?.next()}
          className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-full bg-slate-900/50 p-2 text-slate-200 backdrop-blur-xs hover:bg-slate-900/80"
          aria-label="Next page"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Read Aloud Mini-Player */}
        {ttsOpen && (
          <div className="fixed inset-x-3 bottom-4 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl border border-slate-700/80 bg-slate-950/95 px-4 py-2.5 text-slate-100 shadow-2xl backdrop-blur-md">
            <div className="flex items-center gap-2">
              <button
                onClick={toggleTtsPlayPause}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white hover:bg-emerald-500"
                title={ttsPlaying ? 'Pause' : 'Play'}
              >
                {ttsPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
              <button
                onClick={() => {
                  stopTts();
                  setTtsOpen(false);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700"
                title="Stop Read Aloud"
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <div className="ml-1">
                <p className="text-xs font-semibold text-white">Read Aloud</p>
                <p className="text-[11px] text-slate-400">
                  Part {Math.min(ttsChunkIndex + 1, Math.max(1, ttsTotalChunks))} of {ttsTotalChunks}
                </p>
              </div>
            </div>

            <select
              value={ttsRate}
              onChange={(e) => {
                const newRate = Number(e.target.value);
                setTtsRate(newRate);
                if (ttsPlaying) {
                  window.speechSynthesis.cancel();
                  speakChunk(ttsChunkIndex, newRate);
                }
              }}
              className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 focus:outline-none"
            >
              <option value={0.8}>0.8x</option>
              <option value={1}>1.0x</option>
              <option value={1.25}>1.25x</option>
              <option value={1.5}>1.5x</option>
              <option value={1.8}>1.8x</option>
            </select>
          </div>
        )}
      </div>

      {/* Table of Contents Modal */}
      {tocOpen && (
        <div className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-xs">
          <div className="flex h-full w-80 max-w-[85vw] flex-col border-r border-slate-800 bg-slate-950 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="flex items-center gap-2 font-semibold">
                <BookOpen className="h-4 w-4 text-indigo-400" />
                <span>Chapters</span>
              </div>
              <button onClick={() => setTocOpen(false)} className="rounded-lg p-1 hover:bg-slate-800">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {toc.length === 0 ? (
                <p className="p-4 text-xs text-slate-500">No table of contents found.</p>
              ) : (
                toc.map((item) => (
                  <button
                    key={item.id + item.href}
                    onClick={() => {
                      renditionRef.current?.display(item.href);
                      setTocOpen(false);
                    }}
                    className="block w-full rounded-xl px-3 py-2.5 text-left text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
                  >
                    {item.label}
                  </button>
                ))
              )}
            </div>
          </div>
          <div className="flex-1" onClick={() => setTocOpen(false)} />
        </div>
      )}

      {/* Highlight & Note Popover */}
      {pendingSelection && (
        <HighlightPopover
          selectedText={pendingSelection.text}
          pageOrChapter={currentChapter || `${progressPct}%`}
          onSave={handleSaveHighlight}
          onCancel={() => setPendingSelection(null)}
        />
      )}

      <BookmarksModal
        open={bookmarksOpen}
        onClose={() => setBookmarksOpen(false)}
        bookmarks={bookmarks}
        onJump={(bm) => renditionRef.current?.display(bm.location)}
        onDelete={onDeleteBookmark}
      />

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSearch={handleSearchEpub}
        onSelectResult={(r) => renditionRef.current?.display(r.target)}
      />
    </div>
  );
}
