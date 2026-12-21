import { useState, type FormEvent } from 'react';
import { IconPlus, IconX } from '../components/Icons';
import { Segmented } from '../components/ui';
import { errorMessage, supabase } from '../lib/supabase';
import { Logo } from './Auth';
import { textOn } from '../lib/colors';

const DEFAULT_RESIDENTS = ['Casper', 'Robin', 'Senne', 'Martijn', 'Julie'];

export function Onboarding(props: { pendingCode: string | null; onDone(): void }) {
  const [mode, setMode] = useState<'join' | 'create'>(props.pendingCode ? 'join' : 'create');
  const [name, setName] = useState('Ons huis');
  const [residents, setResidents] = useState(DEFAULT_RESIDENTS);
  const [newName, setNewName] = useState('');
  const [code, setCode] = useState(props.pendingCode ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('create_household', { p_name: name, p_residents: residents });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else props.onDone();
  };

  const join = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.rpc('join_household', { p_code: code });
    setBusy(false);
    if (error) setError(errorMessage(error));
    else props.onDone();
  };

  const addResident = () => {
    const n = newName.trim();
    if (n && !residents.includes(n)) setResidents([...residents, n]);
    setNewName('');
  };

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo size={52} />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Welkom!</h1>
          <p className="mt-1 text-stone-500">Maak een huishouden aan of doe mee met een uitnodiging.</p>
        </div>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'create', label: 'Nieuw huishouden' }, { value: 'join', label: 'Ik heb een code' }]} />

        <div className="mt-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-black/5 dark:bg-stone-900 dark:ring-white/10">
          {mode === 'create' ? (
            <form onSubmit={create} className="space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-stone-600 dark:text-stone-400">Naam</span>
                <input value={name} onChange={(e) => setName(e.target.value)} className="input" required />
              </label>
              <div>
                <span className="mb-1.5 block text-sm font-medium text-stone-600 dark:text-stone-400">Bewoners (vaste mee-eters)</span>
                <div className="flex flex-wrap gap-2">
                  {residents.map((r) => (
                    <span key={r} className="inline-flex h-9 items-center gap-1 rounded-full bg-stone-100 pr-1 pl-3 text-sm font-medium dark:bg-stone-800">
                      {r}
                      <button type="button" onClick={() => setResidents(residents.filter((x) => x !== r))} className="grid size-7 place-items-center rounded-full text-stone-400 hover:text-red-500" aria-label={`${r} verwijderen`}>
                        <IconX width={14} height={14} />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addResident(); } }}
                    placeholder="Naam toevoegen"
                    className="input flex-1"
                  />
                  <button type="button" onClick={addResident} className="btn-secondary px-3" aria-label="Toevoegen"><IconPlus /></button>
                </div>
              </div>
              <button type="submit" disabled={busy} className="btn-primary w-full py-3">{busy ? 'Bezig…' : 'Huishouden aanmaken'}</button>
            </form>
          ) : (
            <form onSubmit={join} className="space-y-4">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="CODE"
                className="input text-center text-2xl font-semibold tracking-[0.3em]"
                autoCapitalize="characters"
                required
              />
              <button type="submit" disabled={busy || code.trim().length < 4} className="btn-primary w-full py-3">{busy ? 'Bezig…' : 'Meedoen'}</button>
            </form>
          )}
          {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}
        </div>
        <button onClick={() => void supabase.auth.signOut()} className="mt-6 w-full text-sm text-stone-500">Uitloggen</button>
      </div>
    </div>
  );
}

/** Na het meedoen: kies welke bewoner jij bent */
export function PickMe(props: { onDone(): void; persons: { id: string; name: string; color: string; user_id: string | null }[]; userId: string }) {
  const [busy, setBusy] = useState(false);
  const pick = async (id: string) => {
    setBusy(true);
    await supabase.from('persons').update({ user_id: props.userId }).eq('id', id);
    props.onDone();
  };
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm text-center">
        <Logo size={52} />
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Wie ben jij?</h1>
        <p className="mt-1 mb-6 text-stone-500">Dan weet de app welke naam bij jou hoort.</p>
        <div className="flex flex-wrap justify-center gap-2">
          {props.persons.filter((p) => !p.user_id).map((p) => (
            <button key={p.id} disabled={busy} onClick={() => void pick(p.id)} className="h-11 rounded-full px-5 font-medium shadow-sm" style={{ background: p.color, color: textOn(p.color) }}>
              {p.name}
            </button>
          ))}
        </div>
        <button onClick={props.onDone} className="mt-6 text-sm text-stone-500">Overslaan</button>
      </div>
    </div>
  );
}
