import { useState, type FormEvent } from 'react';
import { BookMarked, Lock, Mail, Sparkles } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

export function AuthScreen() {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setMessage(null);

    try {
      if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        setMessage({
          type: 'info',
          text: 'Account created! Check your email for a confirmation link (or sign in if email confirmation is disabled).',
        });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) {
      setMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Authentication failed.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900/80 p-7 shadow-2xl backdrop-blur-md">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600/20 text-indigo-400 ring-1 ring-indigo-500/40">
            <BookMarked className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Lumina Reader</h1>
            <p className="text-xs text-slate-400">
              PDF & EPUB reader • Synced highlights & notes
            </p>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-200">
            <p className="font-semibold text-amber-300">Setup needed before signing in</p>
            <p className="mt-1">
              Add your <code className="rounded bg-slate-950 px-1 py-0.5">VITE_SUPABASE_URL</code>,{' '}
              <code className="rounded bg-slate-950 px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code>, and{' '}
              <code className="rounded bg-slate-950 px-1 py-0.5">VITE_GOOGLE_CLIENT_ID</code> to your{' '}
              <code className="rounded bg-slate-950 px-1 py-0.5">.env</code> file (or Netlify Environment Variables).
            </p>
            <p className="mt-2 text-amber-300/90">
              See <code className="rounded bg-slate-950 px-1 py-0.5">SETUP_GUIDE.md</code> for the 5-minute walkthrough.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-500" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pr-3.5 pl-10 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {message && (
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs ${
                  message.type === 'error'
                    ? 'border border-rose-500/30 bg-rose-500/10 text-rose-300'
                    : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                }`}
              >
                {message.text}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              <Sparkles className="h-4 w-4" />
              {loading
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In to My Library'
                : 'Create Free Account'}
            </button>

            <p className="text-center text-xs text-slate-400">
              {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setMessage(null);
                }}
                className="font-semibold text-indigo-400 hover:text-indigo-300"
              >
                {mode === 'signin' ? 'Sign up' : 'Sign in'}
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
