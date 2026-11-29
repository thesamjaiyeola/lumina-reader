import { useState } from 'react';
import { Hash, Plus } from 'lucide-react';
import { PRESET_TAGS } from '../types';

interface TagPickerProps {
  selectedTags: string[];
  onChange: (tags: string[]) => void;
}

export function TagPicker({ selectedTags, onChange }: TagPickerProps) {
  const [customInput, setCustomInput] = useState('');

  const allOptions = Array.from(new Set([...PRESET_TAGS, ...selectedTags]));

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      onChange(selectedTags.filter((t) => t !== tag));
    } else {
      onChange([...selectedTags, tag]);
    }
  };

  const addCustomTag = () => {
    const clean = customInput
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/\s+/g, '-');
    if (!clean) return;
    if (!selectedTags.includes(clean)) {
      onChange([...selectedTags, clean]);
    }
    setCustomInput('');
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {allOptions.map((tag) => {
          const active = selectedTags.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggleTag(tag)}
              className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                active
                  ? 'bg-indigo-600 text-white ring-1 ring-indigo-400'
                  : 'bg-slate-800/90 text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Hash className="h-2.5 w-2.5 opacity-80" />
              {tag}
            </button>
          );
        })}
      </div>

      <div className="flex gap-1.5">
        <input
          type="text"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustomTag();
            }
          }}
          placeholder="Add custom tag (e.g. chapter1)..."
          className="flex-1 rounded-lg border border-slate-700/80 bg-slate-950/70 px-2.5 py-1 text-[11px] text-slate-200 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="button"
          onClick={addCustomTag}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-slate-700"
        >
          <Plus className="h-3 w-3" />
          Tag
        </button>
      </div>
    </div>
  );
}
