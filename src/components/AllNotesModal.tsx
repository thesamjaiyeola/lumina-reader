import { useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  Edit3,
  FileDown,
  Hash,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  HIGHLIGHT_COLORS,
  type BookRecord,
  type HighlightColor,
  type HighlightRecord,
} from '../types';
import {
  exportCrossBookHighlightsToDocx,
  formatCrossBookHighlightsAsText,
} from '../lib/exportNotes';
import { TagPicker } from './TagPicker';
import { AiAssistantModal } from './AiAssistantModal';

interface AllNotesModalProps {
  open: boolean;
  onClose: () => void;
  books: BookRecord[];
  highlights: HighlightRecord[];
  onUpdateHighlight: (
    id: string,
    updates: { note?: string; color?: HighlightColor; tags?: string[] }
  ) => Promise<void>;
  onDeleteHighlight: (id: string) => Promise<void>;
}

export function AllNotesModal({
  open,
  onClose,
  books,
  highlights,
  onUpdateHighlight,
  onDeleteHighlight,
}: AllNotesModalProps) {
  const [query, setQuery] = useState('');
  const [bookFilter, setBookFilter] = useState<string>('all');
  const [colorFilter, setColorFilter] = useState<HighlightColor | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [aiHighlight, setAiHighlight] = useState<HighlightRecord | null>(null);

  if (!open) return null;

  const booksById: Record<string, BookRecord> = {};
  for (const b of books) booksById[b.id] = b;

  const availableTags = Array.from(
    new Set(highlights.flatMap((h) => h.tags ?? []))
  ).sort();

  const filtered = highlights.filter((h) => {
    if (bookFilter !== 'all' && h.book_id !== bookFilter) return false;
    if (colorFilter !== 'all' && h.color !== colorFilter) return false;
    if (tagFilter !== 'all' && !(h.tags ?? []).includes(tagFilter)) return false;

    const q = query.trim().toLowerCase();
    if (!q) return true;
    const bookTitle = booksById[h.book_id]?.title.toLowerCase() ?? '';
    return (
      h.selected_text.toLowerCase().includes(q) ||
      h.note.toLowerCase().includes(q) ||
      bookTitle.includes(q) ||
      h.page_or_chapter.toLowerCase().includes(q) ||
      (h.tags ?? []).some((t) => t.toLowerCase().includes(q))
    );
  });

  const handleCopy = async () => {
    const text = formatCrossBookHighlightsAsText(filtered, booksById);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await exportCrossBookHighlightsToDocx(filtered, booksById);
    } finally {
      setExporting(false);
    }
  };

  const startEdit = (h: HighlightRecord) => {
    setEditingId(h.id);
    setEditNote(h.note);
    setEditTags(h.tags ?? []);
  };

  const saveEdit = async (id: string) => {
    await onUpdateHighlight(id, { note: editNote.trim(), tags: editTags });
    setEditingId(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs">
      <div className="flex h-[90dvh] w-full max-w-3xl flex-col rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-white">All Notes & Highlights</h2>
            <p className="text-xs text-slate-400">
              Showing {filtered.length} of {highlights.length} across {books.length}{' '}
              {books.length === 1 ? 'book' : 'books'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="space-y-3 border-b border-slate-800/80 px-5 py-3.5">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search across all books, notes, quotes, or tags..."
                className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={bookFilter}
              onChange={(e) => setBookFilter(e.target.value)}
              className="max-w-[220px] rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="all">All Books</option>
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setColorFilter('all')}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium ${
                  colorFilter === 'all'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                }`}
              >
                All Colors
              </button>
              {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => (
                <button
                  key={c}
                  onClick={() => setColorFilter(colorFilter === c ? 'all' : c)}
                  className={`h-5 w-5 rounded-full border-2 transition ${HIGHLIGHT_COLORS[c].bg} ${
                    colorFilter === c ? 'scale-110 border-white ring-2 ring-indigo-400' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                  title={HIGHLIGHT_COLORS[c].label}
                />
              ))}

              {availableTags.length > 0 && (
                <>
                  <span className="mx-1 h-4 w-px bg-slate-800" />
                  <button
                    onClick={() => setTagFilter('all')}
                    className={`rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                      tagFilter === 'all'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-900 text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    All Tags
                  </button>
                  {availableTags.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setTagFilter(tagFilter === tag ? 'all' : tag)}
                      className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-0.5 text-[11px] font-medium ${
                        tagFilter === tag
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Hash className="h-2.5 w-2.5" />
                      {tag}
                    </button>
                  ))}
                </>
              )}
            </div>

            <div className="flex gap-2">
              <button
                disabled={filtered.length === 0}
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy Filtered'}
              </button>
              <button
                disabled={filtered.length === 0 || exporting}
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
              >
                <FileDown className="h-3.5 w-3.5" />
                {exporting ? 'Exporting...' : 'Export .DOCX'}
              </button>
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {filtered.length === 0 ? (
            <div className="py-14 text-center text-sm text-slate-500">
              {highlights.length === 0
                ? 'No highlights yet. Open any book and select text to start building your notes.'
                : 'No highlights match your search or filters.'}
            </div>
          ) : (
            filtered.map((h) => {
              const style = HIGHLIGHT_COLORS[h.color] ?? HIGHLIGHT_COLORS.yellow;
              const book = booksById[h.book_id];
              const isEditing = editingId === h.id;

              return (
                <div
                  key={h.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex items-center gap-1 truncate rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-indigo-300">
                        <BookOpen className="h-3 w-3 shrink-0" />
                        <span className="truncate">{book?.title || 'Unknown Book'}</span>
                      </span>
                      {h.page_or_chapter && (
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {h.page_or_chapter}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        onClick={() => setAiHighlight(h)}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/15 px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-indigo-500/25"
                        title="AI Explain, Summarize & Flashcards"
                      >
                        <Sparkles className="h-3 w-3" />
                        AI
                      </button>
                      <button
                        onClick={() => startEdit(h)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                        title="Edit note & tags"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteHighlight(h.id)}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-950/60 hover:text-rose-400"
                        title="Delete highlight"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <blockquote
                    className={`rounded-xl border-l-4 ${style.border} ${style.bg} px-3.5 py-2.5 text-xs leading-relaxed text-slate-100`}
                  >
                    "{h.selected_text}"
                  </blockquote>

                  {!isEditing && h.tags && h.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {h.tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-0.5 rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-300"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>
                  )}

                  {isEditing ? (
                    <div className="mt-3 space-y-2.5">
                      <TagPicker selectedTags={editTags} onChange={setEditTags} />
                      <textarea
                        rows={2}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Add your thought or note..."
                        className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg px-3 py-1 text-xs text-slate-400 hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(h.id)}
                          className="rounded-lg bg-indigo-600 px-3.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    h.note && (
                      <p className="mt-2.5 rounded-xl bg-slate-950/70 px-3 py-2 text-xs text-slate-300">
                        <span className="font-semibold text-indigo-300">Note: </span>
                        {h.note}
                      </p>
                    )
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      <AiAssistantModal
        highlight={aiHighlight}
        bookTitle={aiHighlight ? booksById[aiHighlight.book_id]?.title : undefined}
        onClose={() => setAiHighlight(null)}
      />
    </div>
  );
}
