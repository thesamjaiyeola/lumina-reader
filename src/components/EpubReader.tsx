import { useEffect, useRef, useState } from 'react';
import ePub, { type Book, type NavItem, type Rendition } from 'epubjs';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  List,
  Minus,
  Plus,
  Sun,
  X,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type BookRecord,
  type HighlightColor,
  type HighlightRecord,
  type ReaderTheme,
} from '../types';
import { HighlightPopover } from './HighlightPopover';

interface EpubReaderProps {
  book: BookRecord;
  fileData: ArrayBuffer;
  highlights: HighlightRecord[];
  onBack: () => void;
  onSaveProgress: (location: string, progress: number) => void;
  onCreateHighlight: (params: {
    selectedText: string;
    note: string;
    color: HighlightColor;
    location: string;
    pageOrChapter: string;
  }) => Promise<void>;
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
  onBack,
  onSaveProgress,
  onCreateHighlight,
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
  const [currentChapter, setCurrentChapter] = useState('');
  const [progressPct, setProgressPct] = useState(Math.round((book.progress || 0) * 100));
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
      if (e.key === 'ArrowRight') rendition.next();
      if (e.key === 'ArrowLeft') rendition.prev();
    };
    window.addEventListener('keydown', handleKey);

    return () => {
      window.clearTimeout(progressTimer);
      window.removeEventListener('keydown', handleKey);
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

    // Remove deleted annotations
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

    // Add new annotations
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

  const handleSaveHighlight = async (color: HighlightColor, note: string) => {
    if (!pendingSelection) return;
    await onCreateHighlight({
      selectedText: pendingSelection.text,
      note,
      color,
      location: pendingSelection.cfiRange,
      pageOrChapter: currentChapter || `${progressPct}%`,
    });
    setPendingSelection(null);
  };

  return (
    <div
      className="flex h-dvh flex-col overflow-hidden"
      style={{ backgroundColor: THEME_STYLES[theme].bg, color: THEME_STYLES[theme].fg }}
    >
      {/* Top Toolbar */}
      <header className="flex items-center justify-between border-b border-slate-700/30 bg-slate-950/90 px-3 py-2.5 text-slate-100 backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2">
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
            className="relative inline-flex items-center gap-1.5 rounded-xl bg-indigo-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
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
    </div>
  );
}
