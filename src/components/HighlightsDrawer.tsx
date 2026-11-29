import { useState } from 'react';
import {
  Check,
  Copy,
  Edit3,
  FileDown,
  Hash,
  MapPin,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { HIGHLIGHT_COLORS, type HighlightColor, type HighlightRecord } from '../types';
import { exportHighlightsToDocx, formatHighlightsAsText } from '../lib/exportNotes';
import { TagPicker } from './TagPicker';
import { AiAssistantModal } from './AiAssistantModal';

interface HighlightsDrawerProps {
  open: boolean;
  onClose: () => void;
  bookTitle: string;
  author: string;
  highlights: HighlightRecord[];
  onJumpToHighlight: (highlight: HighlightRecord) => void;
  onUpdateHighlight: (
    id: string,
    updates: { note?: string; color?: HighlightColor; tags?: string[] }
  ) => Promise<void>;
  onDeleteHighlight: (id: string) => Promise<void>;
}

export function HighlightsDrawer({
  open,
  onClose,
  bookTitle,
  author,
  highlights,
  onJumpToHighlight,
  onUpdateHighlight,
  onDeleteHighlight,
}: HighlightsDrawerProps) {
  const [query, setQuery] = useState('');
  const [colorFilter, setColorFilter] = useState<HighlightColor | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editTags, setEditTags] = useState<string[]>([]);
  const [aiHighlight, setAiHighlight] = useState<HighlightRecord | null>(null);

  if (!open) return null;

  const availableTags = Array.from(
    new Set(highlights.flatMap((h) => h.tags ?? []))
  ).sort();

  const filtered = highlights.filter((h) => {
    if (colorFilter !== 'all' && h.color !== colorFilter) return false;
    if (tagFilter !== 'all' && !(h.tags ?? []).includes(tagFilter)) return false;

    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      h.selected_text.toLowerCase().includes(q) ||
      h.note.toLowerCase().includes(q) ||
      h.page_or_chapter.toLowerCase().includes(q) ||
      (h.tags ?? []).some((t) => t.toLowerCase().includes(q))
    );
  });

  const handleCopyAll = async () => {
    const text = formatHighlightsAsText(bookTitle, author, filtered);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportDocx = async () => {
    setExporting(true);
    try {
      await exportHighlightsToDocx(bookTitle, author, filtered);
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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div>
            <h2 className="text-base font-semibold text-white">Highlights & Notes</h2>
            <p className="text-xs text-slate-400">
              Showing {filtered.length} of {highlights.length} • synced to cloud
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex gap-2 border-b border-slate-800/80 px-4 py-3">
          <button
            disabled={filtered.length === 0}
            onClick={handleCopyAll}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied!' : `Copy (${filtered.length})`}
          </button>
          <button
            disabled={filtered.length === 0 || exporting}
            onClick={handleExportDocx}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-40"
          >
            <FileDown className="h-3.5 w-3.5" />
            {exporting ? 'Exporting...' : `Export .DOCX (${filtered.length})`}
          </button>
        </div>

        <div className="space-y-2.5 border-b border-slate-800/60 px-4 py-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search highlights, notes, or tags..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Color & Tag Filters */}
          <div className="flex flex-wrap items-center gap-1.5">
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
          </div>

          {availableTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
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
            </div>
          )}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              {highlights.length === 0
                ? 'Select any text while reading to highlight it and add your thoughts.'
                : 'No highlights match your current filters.'}
            </div>
          ) : (
            filtered.map((h) => {
              const style = HIGHLIGHT_COLORS[h.color] ?? HIGHLIGHT_COLORS.yellow;
              const isEditing = editingId === h.id;

              return (
                <div
                  key={h.id}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5 transition hover:border-slate-700"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        onJumpToHighlight(h);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-medium text-indigo-300 hover:bg-slate-700"
                    >
                      <MapPin className="h-3 w-3" />
                      {h.page_or_chapter || 'Jump to passage'}
                    </button>

                    <div className="flex items-center gap-1">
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
                    className={`rounded-xl border-l-4 ${style.border} ${style.bg} px-3 py-2 text-xs leading-relaxed text-slate-100`}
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
                    <div className="mt-2.5 space-y-2.5">
                      <TagPicker selectedTags={editTags} onChange={setEditTags} />
                      <textarea
                        rows={2}
                        value={editNote}
                        onChange={(e) => setEditNote(e.target.value)}
                        placeholder="Add your thought or note..."
                        className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setEditingId(null)}
                          className="rounded-lg px-2.5 py-1 text-xs text-slate-400 hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={() => saveEdit(h.id)}
                          className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-500"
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
        bookTitle={bookTitle}
        onClose={() => setAiHighlight(null)}
      />
    </div>
  );
}
