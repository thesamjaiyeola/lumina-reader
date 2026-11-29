import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type BookRecord,
  type HighlightColor,
  type HighlightRecord,
  type PdfHighlightLocation,
  type PdfHighlightRect,
} from '../types';
import { HighlightPopover } from './HighlightPopover';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfReaderProps {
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

export function PdfReader({
  book,
  fileData,
  highlights,
  onBack,
  onSaveProgress,
  onCreateHighlight,
  onOpenHighlights,
  jumpTarget,
  onClearJumpTarget,
}: PdfReaderProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const textLayerRef = useRef<HTMLDivElement | null>(null);
  const pageContainerRef = useRef<HTMLDivElement | null>(null);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const initialPage = Math.max(1, Number(book.last_location) || 1);
  const [pageNum, setPageNum] = useState(initialPage);
  const [numPages, setNumPages] = useState(1);
  const [scale, setScale] = useState(1.25);
  const [loading, setLoading] = useState(true);
  const [pendingSelection, setPendingSelection] = useState<{
    text: string;
    rects: PdfHighlightRect[];
    page: number;
  } | null>(null);

  // Load PDF document once
  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(fileData.slice(0)) });
    loadingTask.promise.then((doc) => {
      if (cancelled) return;
      pdfDocRef.current = doc;
      setNumPages(doc.numPages);
      setPageNum((p) => Math.min(Math.max(1, p), doc.numPages));
      setLoading(false);
    });

    return () => {
      cancelled = true;
      pdfDocRef.current?.destroy();
      pdfDocRef.current = null;
    };
  }, [book.id, fileData]);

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

  const handleSaveHighlight = async (color: HighlightColor, note: string) => {
    if (!pendingSelection) return;
    const loc: PdfHighlightLocation = {
      page: pendingSelection.page,
      rects: pendingSelection.rects,
    };
    await onCreateHighlight({
      selectedText: pendingSelection.text,
      note,
      color,
      location: JSON.stringify(loc),
      pageOrChapter: `Page ${pendingSelection.page}`,
    });
    window.getSelection()?.removeAllRanges();
    setPendingSelection(null);
  };

  // Filter highlights for the current page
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
      <header className="flex items-center justify-between border-b border-slate-800 bg-slate-950/95 px-3 py-2.5 backdrop-blur-md">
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
            <p className="text-[11px] text-slate-400">
              Page {pageNum} of {numPages}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="hidden min-w-[3rem] text-center text-xs text-slate-400 sm:inline">
            {Math.round(scale * 100)}%
          </span>
          <button
            onClick={() => setScale((s) => Math.min(2.5, Number((s + 0.15).toFixed(2))))}
            className="rounded-xl p-2 text-slate-300 hover:bg-slate-800 hover:text-white"
            title="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            onClick={onOpenHighlights}
            className="ml-1 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600/90 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            <Highlighter className="h-3.5 w-3.5" />
            <span>{highlights.length}</span>
          </button>
        </div>
      </header>

      {/* Scrollable PDF Page Area */}
      <div className="flex-1 overflow-auto p-3 sm:p-6">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">
            Loading PDF...
          </div>
        ) : (
          <div className="mx-auto flex justify-center">
            <div
              ref={pageContainerRef}
              onMouseUp={handleCaptureSelection}
              onTouchEnd={() => setTimeout(handleCaptureSelection, 120)}
              className="relative inline-block overflow-hidden rounded-lg bg-white shadow-2xl"
            >
              <canvas ref={canvasRef} className="block" />

              {/* Saved Highlight Overlays */}
              <div className="pointer-events-none absolute inset-0">
                {pageHighlights.map(({ record, rects }) =>
                  rects.map((r, i) => (
                    <div
                      key={`${record.id}-${i}`}
                      onClick={onOpenHighlights}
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
      <footer className="flex items-center justify-center gap-4 border-t border-slate-800 bg-slate-950/95 px-4 py-2.5">
        <button
          disabled={pageNum <= 1}
          onClick={() => setPageNum((p) => Math.max(1, p - 1))}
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

        <button
          disabled={pageNum >= numPages}
          onClick={() => setPageNum((p) => Math.min(numPages, p + 1))}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-4 w-4" />
        </button>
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
    </div>
  );
}
