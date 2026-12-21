import { useState, type FormEvent } from 'react';
import { IconGoogle, IconMail } from '../components/Icons';
import { errorMessage, supabase } from '../lib/supabase';

const redirectTo = () => `${location.origin}${location.pathname}`;

export function Logo({ size = 56 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden>
      <rect width="512" height="512" rx="120" fill="#1d7865" />
      <path d="M128 250 256 140l128 110v122a20 20 0 0 1-20 20H148a20 20 0 0 1-20-20z" fill="#f7f6f3" />
      <rect x="214" y="300" width="84" height="92" rx="14" fill="#1d7865" />
      <circle cx="256" cy="236" r="26" fill="#2a967d" />
    </svg>
  );
}

export function Auth() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendLink = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { emailRedirectTo: redirectTo() } });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else setSent(true);
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setError('Die code klopt niet of is verlopen.');
  };

  const google = async () => {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) setError(errorMessage(error));
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <Logo size={64} />
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">Commune</h1>
          <p className="mt-1 text-stone-500">Week, eten, boodschappen en klusjes. Samen.</p>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5 dark:bg-stone-900 dark:ring-white/10">
          {!sent ? (
            <>
              <button onClick={() => void google()} className="btn-secondary w-full gap-2.5 py-3">
                <IconGoogle /> Doorgaan met Google
              </button>
              <div className="my-5 flex items-center gap-3 text-xs text-stone-400">
                <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" /> of met e-mail <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
              </div>
              <form onSubmit={sendLink} className="space-y-3">
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jij@voorbeeld.nl"
                  className="input"
                />
                <button type="submit" disabled={busy} className="btn-primary w-full gap-2 py-3">
                  <IconMail width={18} height={18} /> {busy ? 'Versturen…' : 'Stuur inloglink'}
                </button>
              </form>
            </>
          ) : (
            <form onSubmit={verify} className="space-y-3">
              <p className="text-sm text-stone-600 dark:text-stone-300">
                We hebben een mail gestuurd naar <strong>{email}</strong>. Klik op de link in de mail en open hem in
                dezelfde browser als waarin je hem aanvroeg. Op de iPhone werkt <strong>Doorgaan met Google</strong> het
                makkelijkst vanuit de app op je beginscherm.
              </p>
              <details className="text-sm text-stone-500">
                <summary className="cursor-pointer">Staat er een code in de mail?</summary>
                <div className="mt-3 space-y-3">
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                    placeholder="123456"
                    className="input text-center text-2xl tracking-[0.4em]"
                  />
                  <button type="submit" disabled={busy || code.length < 6} className="btn-primary w-full py-3">
                    {busy ? 'Controleren…' : 'Inloggen met code'}
                  </button>
                </div>
              </details>
              <button type="button" onClick={() => { setSent(false); setCode(''); }} className="w-full text-sm text-stone-500">
                Ander e-mailadres
              </button>
            </form>
          )}
          {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}
        </div>
      </div>
    </div>
  );
}
