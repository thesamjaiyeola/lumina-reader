import { Bookmark, MapPin, Trash2, X } from 'lucide-react';
import type { BookmarkRecord } from '../types';

interface BookmarksModalProps {
  open: boolean;
  onClose: () => void;
  bookmarks: BookmarkRecord[];
  onJump: (bookmark: BookmarkRecord) => void;
  onDelete: (id: string) => Promise<void>;
}

export function BookmarksModal({
  open,
  onClose,
  bookmarks,
  onJump,
  onDelete,
}: BookmarksModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-sm flex-col border-l border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5">
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">Bookmarks</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4">
          {bookmarks.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Tap the Bookmark icon in the top bar while reading to save your favorite pages.
            </div>
          ) : (
            bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-3.5 py-3"
              >
                <button
                  onClick={() => {
                    onJump(bm);
                    onClose();
                  }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-white">
                      {bm.label || 'Saved Bookmark'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(bm.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </button>
                <button
                  onClick={() => onDelete(bm.id)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-950/60 hover:text-rose-400"
                  title="Remove bookmark"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
