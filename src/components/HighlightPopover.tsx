import { useState } from 'react';
import { Check, MessageSquarePlus, X } from 'lucide-react';
import { HIGHLIGHT_COLORS, type HighlightColor } from '../types';
import { TagPicker } from './TagPicker';

interface HighlightPopoverProps {
  selectedText: string;
  pageOrChapter: string;
  onSave: (color: HighlightColor, note: string, tags: string[]) => Promise<void>;
  onCancel: () => void;
}

export function HighlightPopover({
  selectedText,
  pageOrChapter,
  onSave,
  onCancel,
}: HighlightPopoverProps) {
  const [color, setColor] = useState<HighlightColor>('yellow');
  const [note, setNote] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(color, note.trim(), tags);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-x-3 bottom-4 z-50 mx-auto max-w-lg rounded-2xl border border-slate-700/80 bg-slate-900/95 p-4 shadow-2xl backdrop-blur-md">
      <div className="mb-2 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
            <MessageSquarePlus className="h-3.5 w-3.5" />
            <span>Highlight & Add Thought</span>
            {pageOrChapter && (
              <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
                {pageOrChapter}
              </span>
            )}
          </div>
          <p className="mt-1.5 line-clamp-2 border-l-2 border-amber-400/70 pl-2.5 text-xs italic text-slate-300">
            "{selectedText}"
          </p>
        </div>
        <button
          onClick={onCancel}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          title="Cancel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mb-3 flex items-center gap-2">
        <span className="text-xs text-slate-400">Color:</span>
        {(Object.keys(HIGHLIGHT_COLORS) as HighlightColor[]).map((c) => {
          const active = color === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setColor(c)}
              className={`h-7 w-7 rounded-full border-2 transition ${HIGHLIGHT_COLORS[c].bg} ${
                active ? 'scale-110 border-white ring-2 ring-indigo-400' : 'border-transparent opacity-75 hover:opacity-100'
              }`}
              title={HIGHLIGHT_COLORS[c].label}
            />
          );
        })}
      </div>

      <div className="mb-3">
        <TagPicker selectedTags={tags} onChange={setTags} />
      </div>

      <textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Write your thoughts or notes on this passage (optional)..."
        className="w-full resize-none rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
      />

      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          {saving ? 'Saving...' : note.trim() ? 'Save Highlight & Note' : 'Save Highlight'}
        </button>
      </div>
    </div>
  );
}
