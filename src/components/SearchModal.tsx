import { useState, type FormEvent } from 'react';
import { Loader2, Search, X } from 'lucide-react';

export interface SearchResultItem {
  id: string;
  label: string;
  excerpt: string;
  target: string; // page number string or EPUB CFI
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onSearch: (query: string) => Promise<SearchResultItem[]>;
  onSelectResult: (result: SearchResultItem) => void;
}

export function SearchModal({
  open,
  onClose,
  onSearch,
  onSelectResult,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchedOnce, setSearchedOnce] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setSearchedOnce(true);
    try {
      const found = await onSearch(q);
      setResults(found);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Search in Book</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex gap-2 border-b border-slate-800/80 p-4">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a word or phrase..."
            className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching || !query.trim()}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
          >
            {searching ? 'Searching...' : 'Find'}
          </button>
        </form>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {searching ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching through book...
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              {searchedOnce
                ? 'No matches found for that search.'
                : 'Enter any word or phrase to jump directly to where it appears.'}
            </div>
          ) : (
            results.map((r) => (
              <button
                key={r.id}
                onClick={() => {
                  onSelectResult(r);
                  onClose();
                }}
                className="block w-full rounded-2xl border border-slate-800 bg-slate-900/70 p-3 text-left transition hover:border-indigo-500/50 hover:bg-slate-900"
              >
                <span className="inline-block rounded-md bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-300">
                  {r.label}
                </span>
                <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-300">
                  {r.excerpt}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
