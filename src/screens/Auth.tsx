import { useState, type FormEvent } from 'react';
import { IconGoogle } from '../components/Icons';
import { Segmented } from '../components/ui';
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

/** Supabase-foutmeldingen in gewone taal */
export function authError(e: unknown): string {
  const msg = errorMessage(e);
  if (/database error saving new user|geen toegang/i.test(msg)) {
    return 'Dit e-mailadres staat niet op de lijst. Vraag de beheerder om je toe te voegen.';
  }
  if (/invalid login credentials/i.test(msg)) return 'Onjuist e-mailadres of wachtwoord.';
  if (/already registered|already exists/i.test(msg)) return 'Er bestaat al een account met dit adres. Log in.';
  if (/password should be at least|weak password/i.test(msg)) return 'Kies een wachtwoord van minstens 8 tekens.';
  if (/rate limit|too many/i.test(msg)) return 'Te veel pogingen. Probeer het over een paar minuten opnieuw.';
  if (/email not confirmed/i.test(msg)) return 'Dit account is nog niet bevestigd. Vraag de beheerder om hulp.';
  return msg;
}

type Mode = 'login' | 'signup' | 'forgot';

export function Auth() {
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const mail = email.trim().toLowerCase();
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        if (error) throw error;
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Kies een wachtwoord van minstens 8 tekens.');
        const { data, error } = await supabase.auth.signUp({ email: mail, password, options: { emailRedirectTo: redirectTo() } });
        if (error) throw error;
        if (!data.session) setInfo('Account aangemaakt. Je kunt nu inloggen.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(mail, { redirectTo: redirectTo() });
        if (error) throw error;
        setInfo('Als dit adres een account heeft, krijg je een mail om een nieuw wachtwoord te kiezen.');
      }
    } catch (err) {
      setError(authError(err));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: redirectTo() } });
    if (error) setError(authError(error));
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
          {mode !== 'forgot' && (
            <div className="mb-5">
              <Segmented
                value={mode}
                onChange={(m) => { setMode(m); setError(null); setInfo(null); }}
                options={[{ value: 'login', label: 'Inloggen' }, { value: 'signup', label: 'Account maken' }]}
              />
            </div>
          )}
          {mode === 'forgot' && (
            <div className="mb-4">
              <h2 className="text-lg font-semibold">Wachtwoord vergeten</h2>
              <p className="text-sm text-stone-500">We sturen je een mail om een nieuw wachtwoord te kiezen.</p>
            </div>
          )}

          <form onSubmit={submit} className="space-y-3">
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jij@voorbeeld.nl"
              className="input"
            />
            {mode !== 'forgot' && (
              <input
                type="password"
                required
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'signup' ? 'Kies een wachtwoord (min. 8 tekens)' : 'Wachtwoord'}
                className="input"
              />
            )}
            {mode === 'signup' && (
              <p className="text-xs text-stone-500">Alleen e-mailadressen die de beheerder heeft toegevoegd kunnen een account maken.</p>
            )}
            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              {busy ? 'Bezig…' : mode === 'login' ? 'Inloggen' : mode === 'signup' ? 'Account maken' : 'Stuur mail'}
            </button>
          </form>

          {mode === 'login' && (
            <button type="button" onClick={() => { setMode('forgot'); setError(null); setInfo(null); }} className="mt-3 w-full text-sm text-stone-500">
              Wachtwoord vergeten?
            </button>
          )}
          {mode === 'forgot' && (
            <button type="button" onClick={() => { setMode('login'); setError(null); setInfo(null); }} className="mt-3 w-full text-sm text-stone-500">
              Terug naar inloggen
            </button>
          )}

          {mode !== 'forgot' && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-stone-400">
                <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" /> of <span className="h-px flex-1 bg-stone-200 dark:bg-stone-700" />
              </div>
              <button onClick={() => void google()} className="btn-secondary w-full gap-2.5 py-3">
                <IconGoogle /> Doorgaan met Google
              </button>
            </>
          )}

          {info && <p className="mt-3 rounded-xl bg-accent-50 px-3 py-2 text-sm text-accent-800 dark:bg-accent-950/50 dark:text-accent-200">{info}</p>}
          {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}
        </div>
      </div>
    </div>
  );
}

/** Na de link uit de "wachtwoord vergeten"-mail */
export function NewPassword(props: { onDone(): void }) {
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError('Kies een wachtwoord van minstens 8 tekens.');
    if (password !== repeat) return setError('De wachtwoorden zijn niet gelijk.');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(authError(error));
    else props.onDone();
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={52} />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Nieuw wachtwoord</h1>
        </div>
        <form onSubmit={submit} className="space-y-3 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5 dark:bg-stone-900 dark:ring-white/10">
          <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nieuw wachtwoord" className="input" required />
          <input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Herhaal wachtwoord" className="input" required />
          <button type="submit" disabled={busy} className="btn-primary w-full py-3">{busy ? 'Opslaan…' : 'Opslaan'}</button>
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}
        </form>
      </div>
    </div>
  );
}
