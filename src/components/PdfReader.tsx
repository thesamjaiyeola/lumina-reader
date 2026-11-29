import { useCallback, useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Maximize2,
  Moon,
  Search,
  Sun,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type BookmarkRecord,
  type BookRecord,
  type HighlightColor,
  type HighlightRecord,
  type PdfHighlightLocation,
  type PdfHighlightRect,
} from '../types';
import { HighlightPopover } from './HighlightPopover';
import { BookmarksModal } from './BookmarksModal';
import { SearchModal, type SearchResultItem } from './SearchModal';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfReaderProps {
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

export function PdfReader({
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
}: PdfReaderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const initialPage = Math.max(1, Number(book.last_location) || 1);
  const [pageNum, setPageNum] = useState(initialPage);
  const [numPages, setNumPages] = useState(1);
  const [scale, setScale] = useState(1.0);
  const [autoFit, setAutoFit] = useState(true);
  const [nightMode, setNightMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookmarksOpen, setBookmarksOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const [pendingSelection, setPendingSelection] = useState<{
    text: string;
    rects: PdfHighlightRect[];
    page: number;
  } | null>(null);

  const computeAutoFitScale = useCallback(async (pageToMeasure: number) => {
    const doc = pdfDocRef.current;
    const scrollEl = scrollAreaRef.current;
    if (!doc || !scrollEl) return;
    const page = await doc.getPage(pageToMeasure);
    const baseViewport = page.getViewport({ scale: 1 });
    const availableWidth = Math.max(260, scrollEl.clientWidth - 24);
    const fit = Number(Math.min(2.2, Math.max(0.5, availableWidth / baseViewport.width)).toFixed(2));
    setScale(fit);
  }, []);

  // Load PDF document once
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(fileData.slice(0)) });
    loadingTask.promise.then(async (doc) => {
      if (cancelled) return;
      pdfDocRef.current = doc;
      setNumPages(doc.numPages);
      const startPage = Math.min(Math.max(1, initialPage), doc.numPages);
      setPageNum(startPage);
      await computeAutoFitScale(startPage);
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
      pdfDocRef.current?.destroy();
      pdfDocRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id, fileData]);

  // Re-fit on window resize when autoFit is active
  useEffect(() => {
    if (!autoFit || loading) return;
    const handleResize = () => computeAutoFitScale(pageNum);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [autoFit, loading, pageNum, computeAutoFitScale]);

  // Render current page + text layer
  useEffect(() => {
    const doc = pdfDocRef.current;
    const canvas = canvasRef.current;
    const textLayerEl = textLayerRef.current;
    if (!doc || !canvas || !textLayerEl || loading) return;

    let cancelled = false;
    let activeTextLayer: pdfjsLib.TextLayer | null = null;

    doc.getPage(pageNum).then(async (page) => {
      if (cancelled) return;

      const viewport = page.getViewport({ scale });
      const outputScale = window.devicePixelRatio || 1;

      canvas.width = Math.floor(viewport.width * outputScale);
      canvas.height = Math.floor(viewport.height * outputScale);
      canvas.style.width = `${Math.floor(viewport.width)}px`;
      canvas.style.height = `${Math.floor(viewport.height)}px`;

      textLayerEl.innerHTML = '';
      textLayerEl.style.width = `${Math.floor(viewport.width)}px`;
      textLayerEl.style.height = `${Math.floor(viewport.height)}px`;
      textLayerEl.style.setProperty('--scale-factor', String(scale));

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const transform =
        outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined;

      await page.render({
        canvasContext: ctx,
        viewport,
        transform,
      }).promise;

      if (cancelled) return;

      const textContent = await page.getTextContent();
      if (cancelled) return;

      activeTextLayer = new pdfjsLib.TextLayer({
        textContentSource: textContent,
        container: textLayerEl,
        viewport,
      });
      await activeTextLayer.render();
    });

    const pct = numPages > 0 ? pageNum / numPages : 0;
    onSaveProgress(String(pageNum), Number(pct.toFixed(4)));

    return () => {
      cancelled = true;
      activeTextLayer?.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageNum, scale, loading, numPages]);

  // Keyboard navigation
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') setPageNum((p) => Math.min(numPages, p + 1));
      if (e.key === 'ArrowLeft') setPageNum((p) => Math.max(1, p - 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [numPages]);

  // Jump to highlight page
  useEffect(() => {
    if (!jumpTarget) return;
    try {
      const parsed = JSON.parse(jumpTarget.location) as PdfHighlightLocation;
      if (parsed.page) setPageNum(parsed.page);
    } catch {
      // ignore
    }
    onClearJumpTarget();
  }, [jumpTarget, onClearJumpTarget]);

  const goPrev = () => setPageNum((p) => Math.max(1, p - 1));
  const goNext = () => setPageNum((p) => Math.min(numPages, p + 1));

  // Capture text selection in PDF textLayer
  const handleCaptureSelection = () => {
    const sel = window.getSelection();
    const container = pageContainerRef.current;
    if (!sel || sel.isCollapsed || !container) return;

    const text = sel.toString().trim();
    if (!text) return;

    const range = sel.getRangeAt(0);
    if (!container.contains(range.commonAncestorContainer)) return;

    const containerRect = container.getBoundingClientRect();
    const clientRects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 2 && r.height > 2
    );

    if (clientRects.length === 0) return;

    const rects: PdfHighlightRect[] = clientRects.map((r) => ({
      left: ((r.left - containerRect.left) / containerRect.width) * 100,
      top: ((r.top - containerRect.top) / containerRect.height) * 100,
      width: (r.width / containerRect.width) * 100,
      height: (r.height / containerRect.height) * 100,
    }));

    setPendingSelection({ text, rects, page: pageNum });
  };

  // Swipe & Tap-zone handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setTimeout(handleCaptureSelection, 120);
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;

    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;

    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const dt = Date.now() - start.time;

    // Horizontal swipe
    if (Math.abs(dx) > 55 && Math.abs(dy) < 45 && dt < 500) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  const handleAreaClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    if (relX < 0.14) goPrev();
    else if (relX > 0.86) goNext();
  };

  const handleSearchPdf = async (query: string): Promise<SearchResultItem[]> => {
    const doc = pdfDocRef.current;
    if (!doc) return [];
    const q = query.toLowerCase();
    const matches: SearchResultItem[] = [];

    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      const fullText = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ');
      const idx = fullText.toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 50);
        const end = Math.min(fullText.length, idx + query.length + 80);
        const excerpt = (start > 0 ? '...' : '') + fullText.slice(start, end) + (end < fullText.length ? '...' : '');
        matches.push({
          id: `pdf-p-${i}`,
          label: `Page ${i}`,
          excerpt,
          target: String(i),
        });
      }
      if (matches.length >= 40) break;
    }

    return matches;
  };

  const handleSaveHighlight = async (color: HighlightColor, note: string, tags: string[]) => {
    if (!pendingSelection) return;
    const loc: PdfHighlightLocation = {
      page: pendingSelection.page,
      rects: pendingSelection.rects,
    };
    await onCreateHighlight({
      selectedText: pendingSelection.text,
      note,
      color,
      tags,
      location: JSON.stringify(loc),
      pageOrChapter: `Page ${pendingSelection.page}`,
    });
    window.getSelection()?.removeAllRanges();
    setPendingSelection(null);
  };

  const isBookmarked = bookmarks.some((b) => b.location === String(pageNum));

  const pageHighlights = highlights
    .map((h) => {
      try {
        const loc = JSON.parse(h.location) as PdfHighlightLocation;
        return loc.page === pageNum ? { record: h, rects: loc.rects } : null;
      } catch {
        return null;
      }
    })
    .filter((item): item is { record: HighlightRecord; rects: PdfHighlightRect[] } => item !== null);

  return (
    <div className="flex h-dvh flex-col bg-slate-900 text-slate-100">
      {/* Top Toolbar */}
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-2.5 py-2.5 backdrop-blur-md">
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
            <p className="text-[11px] text-slate-400">
              Page {pageNum} of {numPages}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setSearchOpen(true)}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Search in PDF"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            onClick={() => onToggleBookmark(String(pageNum), `Page ${pageNum}`)}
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
            className="hidden rounded-xl px-2 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 sm:inline-flex"
            title="View all bookmarks"
          >
            {bookmarks.length}
          </button>

          <button
            onClick={() => setNightMode((n) => !n)}
            className={`rounded-xl p-2 transition ${
              nightMode
                ? 'bg-indigo-500/20 text-indigo-300'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title={nightMode ? 'Day mode' : 'Night mode'}
          >
            {nightMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            onClick={() => {
              setAutoFit(true);
              computeAutoFitScale(pageNum);
            }}
            className={`hidden rounded-xl p-2 sm:inline-flex ${
              autoFit
                ? 'bg-slate-800 text-indigo-300'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
            title="Fit to screen width"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            onClick={() => {
              setAutoFit(false);
              setScale((s) => Math.max(0.5, Number((s - 0.15).toFixed(2))));
            }}
            className="hidden rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white md:inline-flex"
            title="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            onClick={() => {
              setAutoFit(false);
              setScale((s) => Math.min(2.5, Number((s + 0.15).toFixed(2))));
            }}
            className="hidden rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white md:inline-flex"
            title="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>

          <button
            onClick={onOpenHighlights}
            className="ml-0.5 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600/90 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Highlighter className="h-3.5 w-3.5" />
            <span>{highlights.length}</span>
          </button>
        </div>
      </header>

      {/* Scrollable PDF Page Area */}
      <div
        ref={scrollAreaRef}
        onClick={handleAreaClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex-1 overflow-auto p-3 sm:p-6"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            Loading PDF...
          </div>
        ) : (
          <div className="mx-auto flex justify-center">
            <div
              ref={pageContainerRef}
              onMouseUp={handleCaptureSelection}
              className="relative inline-block overflow-hidden rounded-lg bg-white shadow-2xl transition-[filter] duration-200"
              style={
                nightMode
                  ? { filter: 'invert(0.92) hue-rotate(180deg)' }
                  : undefined
              }
            >
              <canvas ref={canvasRef} className="block" />

              {/* Saved Highlight Overlays */}
              <div className="pointer-events-none absolute inset-0">
                {pageHighlights.map(({ record, rects }) =>
                  rects.map((r, i) => (
                    <div
                      key={`${record.id}-${i}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenHighlights();
                      }}
                      className={`pointer-events-auto absolute cursor-pointer rounded-xs ${
                        HIGHLIGHT_COLORS[record.color]?.bg ?? HIGHLIGHT_COLORS.yellow.bg
                      }`}
                      style={{
                        left: `${r.left}%`,
                        top: `${r.top}%`,
                        width: `${r.width}%`,
                        height: `${r.height}%`,
                        mixBlendMode: 'multiply',
                      }}
                      title={record.note ? `Note: ${record.note}` : record.selected_text}
                    />
                  ))
                )}
              </div>

              {/* Selectable Text Layer */}
              <div ref={textLayerRef} className="textLayer" />
            </div>
          </div>
        )}
      </div>

      {/* Bottom Page Bar */}
      <footer className="flex items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/95 px-3 py-2.5 sm:justify-center sm:gap-4">
        <button
          disabled={pageNum <= 1}
          onClick={goPrev}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
          Prev
        </button>

        <div className="flex items-center gap-1.5 text-xs text-slate-300">
          <input
            type="number"
            min={1}
            max={numPages}
            value={pageNum}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (v >= 1 && v <= numPages) setPageNum(v);
            }}
            className="w-14 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-center text-xs text-white focus:border-indigo-500 focus:outline-none"
          />
          <span className="text-slate-500">/ {numPages}</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setBookmarksOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-amber-300 sm:hidden"
            title="Bookmarks"
          >
            <Bookmark className="h-3.5 w-3.5" />
            {bookmarks.length}
          </button>
          <button
            disabled={pageNum >= numPages}
            onClick={goNext}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </footer>

      {pendingSelection && (
        <HighlightPopover
          selectedText={pendingSelection.text}
          pageOrChapter={`Page ${pendingSelection.page}`}
          onSave={handleSaveHighlight}
          onCancel={() => {
            window.getSelection()?.removeAllRanges();
            setPendingSelection(null);
          }}
        />
      )}

      <BookmarksModal
        open={bookmarksOpen}
        onClose={() => setBookmarksOpen(false)}
        bookmarks={bookmarks}
        onJump={(bm) => {
          const p = Number(bm.location);
          if (p >= 1 && p <= numPages) setPageNum(p);
        }}
        onDelete={onDeleteBookmark}
      />

      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSearch={handleSearchPdf}
        onSelectResult={(r) => {
          const p = Number(r.target);
          if (p >= 1 && p <= numPages) setPageNum(p);
        }}
      />
    </div>
  );
}
