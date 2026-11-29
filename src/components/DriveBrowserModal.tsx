import { useEffect, useState } from 'react';
import { Cloud, FileText, Loader2, Search, X } from 'lucide-react';
import {
  clearDriveToken,
  listDriveEbooks,
  requestDriveAccessToken,
  type DriveEbookFile,
} from '../lib/googleDrive';

interface DriveBrowserModalProps {
  open: boolean;
  onClose: () => void;
  existingDriveIds: Set<string>;
  onImportDriveFile: (file: DriveEbookFile) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DriveBrowserModal({
  open,
  onClose,
  existingDriveIds,
  onImportDriveFile,
}: DriveBrowserModalProps) {
  const [files, setFiles] = useState<DriveEbookFile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = async (query = '') => {
    setLoading(true);
    setError(null);
    try {
      let token = await requestDriveAccessToken(true);
      try {
        const list = await listDriveEbooks(token, query);
        setFiles(list);
      } catch (err) {
        // If old token lacked drive.readonly scope, force re-consent once
        if (err instanceof Error && err.message.includes('reconnect')) {
          clearDriveToken();
          token = await requestDriveAccessToken(true);
          const list = await listDriveEbooks(token, query);
          setFiles(list);
        } else {
          throw err;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load Google Drive files.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadFiles('');
    }
  }, [open]);

  if (!open) return null;

  const handleImport = async (file: DriveEbookFile) => {
    setImportingId(file.id);
    setError(null);
    try {
      await onImportDriveFile(file);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import book from Google Drive.');
    } finally {
      setImportingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[85dvh] w-full max-w-xl flex-col rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-base font-semibold text-white">Open from Google Drive</h2>
              <p className="text-xs text-slate-400">
                Select any existing PDF or EPUB in your Google Drive
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadFiles(search);
          }}
          className="flex gap-2 border-b border-slate-800/80 px-5 py-3"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your Drive PDFs & EPUBs..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pr-3 pl-9 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-50"
          >
            Search
          </button>
        </form>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading your Google Drive ebooks...
            </div>
          ) : files.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No PDF or EPUB files found in your Google Drive.
            </div>
          ) : (
            files.map((f) => {
              const alreadyAdded = existingDriveIds.has(f.id);
              const isImporting = importingId === f.id;

              return (
                <div
                  key={f.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold uppercase ${
                        f.format === 'epub'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      <FileText className="h-3 w-3" />
                      {f.format}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-white">{f.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {[formatBytes(f.size), f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : '']
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    </div>
                  </div>

                  <button
                    disabled={Boolean(importingId)}
                    onClick={() => handleImport(f)}
                    className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      alreadyAdded
                        ? 'border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                        : 'bg-indigo-600 text-white hover:bg-indigo-500'
                    } disabled:opacity-50`}
                  >
                    {isImporting ? 'Opening...' : alreadyAdded ? 'Open' : 'Import & Read'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
