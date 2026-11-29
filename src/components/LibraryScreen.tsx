import { useRef, useState, type ChangeEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Cloud,
  CloudOff,
  FileText,
  Flame,
  Highlighter,
  LogOut,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import type { BookFormat, BookRecord } from '../types';
import { computeFileFingerprint } from '../lib/fingerprint';
import { cacheBookFile, getCachedBookFile, removeCachedBookFile } from '../lib/localCache';
import {
  deleteBookRecord,
  updateBookMetadata,
  upsertBook,
} from '../lib/database';
import { extractBookMetadata } from '../lib/bookMetadata';
import {
  downloadBookFromDrive,
  getStoredDriveToken,
  isGoogleDriveConfigured,
  requestDriveAccessToken,
  uploadBookToDrive,
  type DriveEbookFile,
} from '../lib/googleDrive';
import { supabase } from '../lib/supabase';
import { DriveBrowserModal } from './DriveBrowserModal';

interface LibraryScreenProps {
  user: User;
  books: BookRecord[];
  highlightCounts: Record<string, number>;
  totalHighlights: number;
  readingStreak: number;
  onRefresh: () => Promise<void>;
  onOpenBook: (book: BookRecord, data: ArrayBuffer) => void;
  onOpenBookHighlights: (book: BookRecord) => void;
  onOpenAllNotes: () => void;
}

export function LibraryScreen({
  user,
  books,
  highlightCounts,
  totalHighlights,
  readingStreak,
  onRefresh,
  onOpenBook,
  onOpenBookHighlights,
  onOpenAllNotes,
}: LibraryScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [driveConnected, setDriveConnected] = useState(Boolean(getStoredDriveToken()));
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleImportFromDrive = async (driveFile: DriveEbookFile) => {
    const cleanTitle = driveFile.name.replace(/\.(pdf|epub)$/i, '');
    setErrorMsg(null);
    setBusyMessage(`Downloading "${cleanTitle}" from Google Drive...`);
    try {
      const token = await requestDriveAccessToken(!getStoredDriveToken());
      setDriveConnected(true);
      const buffer = await downloadBookFromDrive(token, driveFile.id);
      const fingerprint = await computeFileFingerprint(buffer);
      await cacheBookFile(fingerprint, buffer);

      setBusyMessage('Extracting cover & book info...');
      const meta = await extractBookMetadata(buffer, driveFile.format, cleanTitle);

      setBusyMessage('Syncing book metadata...');
      const book = await upsertBook({
        userId: user.id,
        fingerprint,
        title: meta.title,
        author: meta.author,
        format: driveFile.format,
        driveFileId: driveFile.id,
        coverUrl: meta.coverUrl,
        fileSize: driveFile.size || buffer.byteLength,
      });

      await onRefresh();
      onOpenBook(book, buffer);
    } finally {
      setBusyMessage(null);
    }
  };

  const handleConnectDrive = async () => {
    setErrorMsg(null);
    try {
      await requestDriveAccessToken(true);
      setDriveConnected(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not connect Google Drive.');
    }
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'pdf' && ext !== 'epub') {
      setErrorMsg('Please choose a .pdf or .epub ebook file.');
      return;
    }

    const format: BookFormat = ext;
    const cleanTitle = file.name.replace(/\.(pdf|epub)$/i, '');
    setErrorMsg(null);
    setBusyMessage(`Reading "${cleanTitle}"...`);

    try {
      const buffer = await file.arrayBuffer();
      const fingerprint = await computeFileFingerprint(buffer);
      await cacheBookFile(fingerprint, buffer);

      let driveFileId: string | null = null;
      if (isGoogleDriveConfigured) {
        try {
          setBusyMessage(`Uploading "${cleanTitle}" to your Google Drive...`);
          const token = await requestDriveAccessToken(!getStoredDriveToken());
          setDriveConnected(true);
          driveFileId = await uploadBookToDrive(
            token,
            file.name,
            file.type || (format === 'pdf' ? 'application/pdf' : 'application/epub+zip'),
            buffer
          );
        } catch (driveErr) {
          // Still save to Supabase so highlights work even if Drive upload was skipped
          setErrorMsg(
            driveErr instanceof Error
              ? `Saved locally, but Google Drive sync skipped: ${driveErr.message}`
              : 'Saved locally without Google Drive sync.'
          );
        }
      }

      setBusyMessage('Extracting cover & book info...');
      const meta = await extractBookMetadata(buffer, format, cleanTitle);

      setBusyMessage('Syncing book metadata...');
      const book = await upsertBook({
        userId: user.id,
        fingerprint,
        title: meta.title,
        author: meta.author,
        format,
        driveFileId,
        coverUrl: meta.coverUrl,
        fileSize: file.size,
      });

      await onRefresh();
      onOpenBook(book, buffer);
    } catch (err) {
      const rawMsg =
        err instanceof Error
          ? err.message
          : typeof err === 'object' && err !== null && 'message' in err
          ? String((err as { message: unknown }).message)
          : '';
      setErrorMsg(rawMsg || `Failed to add book: ${JSON.stringify(err)}`);
    } finally {
      setBusyMessage(null);
    }
  };

  const enrichCoverIfMissing = async (book: BookRecord, buffer: ArrayBuffer) => {
    if (book.cover_url && book.author) return;
    try {
      const meta = await extractBookMetadata(buffer, book.format, book.title);
      if (meta.coverUrl || meta.author) {
        await updateBookMetadata(book.id, {
          title: book.title || meta.title,
          author: book.author || meta.author,
          cover_url: book.cover_url || meta.coverUrl,
        });
      }
    } catch {
      // non-fatal
    }
  };

  const handleSelectBook = async (book: BookRecord) => {
    setErrorMsg(null);
    try {
      const cached = await getCachedBookFile(book.fingerprint);
      if (cached) {
        enrichCoverIfMissing(book, cached);
        onOpenBook(book, cached);
        return;
      }

      if (!book.drive_file_id) {
        setErrorMsg(
          `This book isn't cached on this device yet and wasn't uploaded to Google Drive. Tap "Add from Device" and select the same ${book.format.toUpperCase()} file — your highlights will re-attach automatically!`
        );
        return;
      }

      setBusyMessage(`Downloading "${book.title}" from Google Drive...`);
      const token = await requestDriveAccessToken(!getStoredDriveToken());
      setDriveConnected(true);
      const buffer = await downloadBookFromDrive(token, book.drive_file_id);
      await cacheBookFile(book.fingerprint, buffer);
      enrichCoverIfMissing(book, buffer);
      onOpenBook(book, buffer);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not open book.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleDeleteBook = async (book: BookRecord) => {
    if (!confirm(`Remove "${book.title}" and its highlights from your library?`)) return;
    setErrorMsg(null);
    try {
      await deleteBookRecord(book.id);
      await removeCachedBookFile(book.fingerprint);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not delete book.');
    }
  };

  return (
    <div className="min-h-dvh bg-slate-950 text-slate-100">
      {/* Top Nav */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white">Lumina Reader</h1>
              <p className="text-[11px] text-slate-400">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenAllNotes}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/25"
              title="Search all highlights & notes across every book"
            >
              <Highlighter className="h-3.5 w-3.5 text-indigo-400" />
              <span>All Notes</span>
              <span className="rounded-md bg-indigo-600/40 px-1.5 py-0.5 text-[10px]">
                {totalHighlights}
              </span>
            </button>

            {isGoogleDriveConfigured && (
              <button
                onClick={handleConnectDrive}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                  driveConnected
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
                title="Google Drive (15 GB free)"
              >
                {driveConnected ? <Cloud className="h-3.5 w-3.5" /> : <CloudOff className="h-3.5 w-3.5" />}
                <span className="hidden sm:inline">
                  {driveConnected ? 'Drive Connected' : 'Connect Drive'}
                </span>
              </button>
            )}

            <button
              onClick={() => onRefresh()}
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800"
              title="Refresh library"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              onClick={() => supabase?.auth.signOut()}
              className="rounded-xl border border-slate-800 bg-slate-900 p-2 text-slate-300 hover:bg-slate-800 hover:text-rose-400"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {/* Reading Stats Strip */}
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
              <Flame className="h-3.5 w-3.5" />
              Reading Streak
            </div>
            <p className="mt-1 text-xl font-bold text-white">
              {readingStreak} {readingStreak === 1 ? 'day' : 'days'}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Books Finished
            </div>
            <p className="mt-1 text-xl font-bold text-white">
              {books.filter((b) => (b.progress || 0) >= 0.95).length}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-sky-300">
              <BookOpen className="h-3.5 w-3.5" />
              Library Books
            </div>
            <p className="mt-1 text-xl font-bold text-white">{books.length}</p>
          </div>
          <div
            onClick={onOpenAllNotes}
            className="cursor-pointer rounded-2xl border border-slate-800/90 bg-slate-900/60 px-4 py-3 transition hover:border-indigo-500/50"
          >
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-300">
              <Highlighter className="h-3.5 w-3.5" />
              Total Highlights
            </div>
            <p className="mt-1 text-xl font-bold text-white">{totalHighlights}</p>
          </div>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white">My Bookshelf</h2>
            <p className="text-xs text-slate-400">
              Books stored in Google Drive • Highlights & notes synced in Supabase
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.epub,application/pdf,application/epub+zip"
              onChange={handleFileUpload}
              className="hidden"
            />
            {isGoogleDriveConfigured && (
              <button
                onClick={() => setDriveModalOpen(true)}
                disabled={Boolean(busyMessage)}
                className="inline-flex items-center gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-slate-800 disabled:opacity-50"
              >
                <Cloud className="h-4 w-4 text-sky-400" />
                From Google Drive
              </button>
            )}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={Boolean(busyMessage)}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Add from Device
            </button>
          </div>
        </div>

        {busyMessage && (
          <div className="mb-5 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 text-xs font-medium text-indigo-200">
            {busyMessage}
          </div>
        )}

        {errorMsg && (
          <div className="mb-5 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {books.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-800 bg-slate-900/40 px-6 py-16 text-center">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-600" />
            <h3 className="text-base font-semibold text-slate-200">Your bookshelf is empty</h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
              Tap <strong>Add PDF or EPUB</strong> to upload your first ebook. It will be saved to your Google Drive and synced across all your devices.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {books.map((book) => {
              const count = highlightCounts[book.id] || 0;
              const pct = Math.round((book.progress || 0) * 100);

              return (
                <div
                  key={book.id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-4 transition hover:border-indigo-500/50"
                >
                  <div
                    onClick={() => handleSelectBook(book)}
                    className="flex cursor-pointer gap-3.5"
                  >
                    {book.cover_url ? (
                      <img
                        src={book.cover_url}
                        alt={book.title}
                        className="h-24 w-16 shrink-0 rounded-xl border border-slate-700/70 object-cover shadow-md"
                      />
                    ) : (
                      <div className="flex h-24 w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-slate-700/60 bg-gradient-to-br from-indigo-950 to-slate-900 text-indigo-300">
                        <BookOpen className="h-6 w-6 opacity-70" />
                        <span className="mt-1 text-[9px] font-bold uppercase opacity-70">
                          {book.format}
                        </span>
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                            book.format === 'epub'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          <FileText className="h-2.5 w-2.5" />
                          {book.format}
                        </span>

                        {book.drive_file_id && (
                          <span className="inline-flex items-center gap-1 text-[10px] text-slate-400" title="Synced to Google Drive">
                            <Cloud className="h-3 w-3 text-sky-400" />
                            Drive
                          </span>
                        )}
                      </div>

                      <h3 className="line-clamp-2 text-sm font-semibold text-white group-hover:text-indigo-300">
                        {book.title}
                      </h3>

                      {book.author && (
                        <p className="mt-0.5 truncate text-xs text-slate-400">{book.author}</p>
                      )}

                      <div className="mt-2.5">
                        <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                          <span>Progress</span>
                          <span>{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className="h-full rounded-full bg-indigo-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                    <button
                      onClick={() => onOpenBookHighlights(book)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800/90 px-2.5 py-1.5 text-xs font-medium text-indigo-300 hover:bg-slate-800"
                    >
                      <Highlighter className="h-3.5 w-3.5" />
                      {count} {count === 1 ? 'Note' : 'Notes'}
                    </button>

                    <button
                      onClick={() => handleDeleteBook(book)}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/60 hover:text-rose-400"
                      title="Delete book"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <DriveBrowserModal
        open={driveModalOpen}
        onClose={() => setDriveModalOpen(false)}
        existingDriveIds={
          new Set(books.map((b) => b.drive_file_id).filter((id): id is string => Boolean(id)))
        }
        onImportDriveFile={handleImportFromDrive}
      />
    </div>
  );
}
