import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  KeyRound,
  Layers,
  Loader2,
  RotateCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getGeminiApiKey,
  runAiStudyAction,
  saveGeminiApiKey,
  type AiMode,
  type Flashcard,
} from '../lib/aiAssistant';
import type { HighlightRecord } from '../types';

interface AiAssistantModalProps {
  highlight: HighlightRecord | null;
  bookTitle?: string;
  onClose: () => void;
}

export function AiAssistantModal({
  highlight,
  bookTitle,
  onClose,
}: AiAssistantModalProps) {
  const [apiKey, setApiKey] = useState(getGeminiApiKey());
  const [keyInput, setKeyInput] = useState(apiKey);
  const [mode, setMode] = useState<AiMode>('explain');
  const [loading, setLoading] = useState(false);
  const [resultText, setResultText] = useState('');
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [flippedIndices, setFlippedIndices] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);

  const runMode = async (targetMode: AiMode, keyToUse: string) => {
    if (!highlight || !keyToUse) return;
    setMode(targetMode);
    setLoading(true);
    setError(null);
    setResultText('');
    setFlashcards([]);
    setFlippedIndices(new Set());

    try {
      const res = await runAiStudyAction({
        mode: targetMode,
        passage: highlight.selected_text,
        note: highlight.note,
        bookTitle,
        apiKey: keyToUse,
      });
      if (res.flashcards) setFlashcards(res.flashcards);
      if (res.text) setResultText(res.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (highlight && apiKey) {
      runMode('explain', apiKey);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight?.id]);

  if (!highlight) return null;

  const handleSaveKey = () => {
    saveGeminiApiKey(keyInput);
    const saved = getGeminiApiKey();
    setApiKey(saved);
    if (saved) runMode(mode, saved);
  };

  const toggleFlip = (idx: number) => {
    setFlippedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88dvh] w-full max-w-xl flex-col rounded-3xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-400" />
            <div>
              <h2 className="text-base font-bold text-white">AI Reading Assistant</h2>
              <p className="text-[11px] text-slate-400">
                Explain, summarize, or create study flashcards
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

        <div className="border-b border-slate-800/70 bg-slate-900/40 px-5 py-3">
          <p className="line-clamp-3 border-l-2 border-amber-400/70 pl-3 text-xs italic text-slate-300">
            "{highlight.selected_text}"
          </p>
        </div>

        {!apiKey ? (
          <div className="space-y-4 p-5">
            <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-xs leading-relaxed text-indigo-200">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-indigo-300">
                <KeyRound className="h-4 w-4" />
                Connect Your Free Gemini API Key
              </div>
              <p>
                Get a free key from{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-white"
                >
                  Google AI Studio
                </a>{' '}
                and paste it below. It stays saved only on your device.
              </p>
            </div>

            <div className="flex gap-2">
              <input
                type="password"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="Paste your AIza... Gemini API key"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
              />
              <button
                onClick={handleSaveKey}
                disabled={!keyInput.trim()}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                Save Key
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex gap-2 border-b border-slate-800/80 px-5 py-3">
              <button
                onClick={() => runMode('explain', apiKey)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  mode === 'explain'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Explain Simply
              </button>
              <button
                onClick={() => runMode('summary', apiKey)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  mode === 'summary'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <BookOpenCheck className="h-3.5 w-3.5" />
                Takeaways
              </button>
              <button
                onClick={() => runMode('flashcards', apiKey)}
                className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  mode === 'flashcards'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Flashcards
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {error && (
                <div className="mb-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              {loading ? (
                <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
                  Thinking...
                </div>
              ) : flashcards.length > 0 ? (
                <div className="space-y-3">
                  <p className="text-[11px] text-slate-400">
                    Tap any card to flip between question and answer:
                  </p>
                  {flashcards.map((card, idx) => {
                    const flipped = flippedIndices.has(idx);
                    return (
                      <button
                        key={idx}
                        onClick={() => toggleFlip(idx)}
                        className={`block w-full rounded-2xl border p-4 text-left transition ${
                          flipped
                            ? 'border-emerald-500/40 bg-emerald-950/20'
                            : 'border-slate-800 bg-slate-900/70 hover:border-indigo-500/50'
                        }`}
                      >
                        <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                          <span>{flipped ? 'Answer' : `Card ${idx + 1} • Question`}</span>
                          <RotateCw className="h-3 w-3" />
                        </div>
                        <p className="text-xs leading-relaxed text-slate-100">
                          {flipped ? card.answer : card.question}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">
                  {resultText}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
