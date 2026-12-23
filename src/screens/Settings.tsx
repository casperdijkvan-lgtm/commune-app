import { useEffect, useState, type FormEvent } from 'react';
import { IconCalendar, IconCopy, IconLogout, IconPlus, IconTrash, IconUserPlus } from '../components/Icons';
import { Section, Sheet } from '../components/ui';
import { PERSON_COLORS, textOn } from '../lib/colors';
import { useStore } from '../lib/store';
import { createAccountFor, errorMessage, icsBaseUrl, supabase, temporaryPassword } from '../lib/supabase';
import type { AllowedEmail, CalendarToken, Person } from '../lib/types';

function accountError(e: unknown): string {
  const msg = errorMessage(e);
  if (/already registered|already exists/i.test(msg)) {
    return 'Er bestaat nog een oud account met dit adres. Verwijder dat eerst in Supabase (Authentication → Users) en tik daarna op Account maken.';
  }
  if (/confirm email is on/i.test(msg)) return 'Het account wacht op bevestiging. Zet in Supabase "Confirm email" uit.';
  if (/rate limit|too many/i.test(msg)) return 'Te veel pogingen. Probeer het over een paar minuten opnieuw.';
  return `Account maken is niet gelukt: ${msg}`;
}

async function copy(text: string, done: () => void) {
  try {
    await navigator.clipboard.writeText(text);
    done();
  } catch {
    window.prompt('Kopieer deze link:', text);
  }
}

export function Settings(props: { open: boolean; onClose(): void }) {
  const s = useStore();
  return (
    <Sheet open={props.open} onClose={props.onClose} title="Instellingen" full>
      <WhoAmI />
      <Residents />
      {s.role === 'admin' && <Access />}
      <CalendarFeed />
      <Password />
      {s.role === 'admin' && <HouseholdName />}
      <button onClick={() => void supabase.auth.signOut()} className="btn-secondary mb-4 w-full gap-2 py-3">
        <IconLogout width={18} height={18} /> Uitloggen
      </button>
    </Sheet>
  );
}

function WhoAmI() {
  const s = useStore();
  const choose = async (p: Person | null) => {
    if (s.me && s.me.id !== p?.id) await s.updatePerson(s.me.id, { user_id: null });
    if (p) await s.updatePerson(p.id, { user_id: s.userId });
  };
  return (
    <Section title="Wie ben jij?" hint="Koppel je account aan een bewoner.">
      <div className="flex flex-wrap gap-2">
        {s.residents.map((p) => {
          const active = s.me?.id === p.id;
          const taken = p.user_id && p.user_id !== s.userId;
          return (
            <button
              key={p.id}
              disabled={!!taken}
              onClick={() => void choose(active ? null : p)}
              className={`h-10 rounded-full border-2 px-4 text-sm font-medium transition disabled:opacity-40 ${active ? '' : 'bg-transparent'}`}
              style={active ? { background: p.color, borderColor: p.color, color: textOn(p.color) } : { borderColor: p.color, color: p.color }}
            >
              {p.name}
            </button>
          );
        })}
      </div>
    </Section>
  );
}

function Residents() {
  const s = useStore();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<string | null>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    void s.addResident(name);
    setName('');
  };

  return (
    <Section title="Bewoners" hint={s.role === 'admin' ? 'De vaste mee-eters. Een account is niet nodig.' : 'De vaste mee-eters. Alleen een beheerder kan bewoners toevoegen.'}>
      <div className="space-y-2">
        {s.residents.map((p, i) => (
          <div key={p.id} className="rounded-2xl bg-stone-50 p-2 dark:bg-stone-800/60">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEditing(editing === p.id ? null : p.id)}
                className="grid size-9 shrink-0 place-items-center rounded-full text-sm font-semibold"
                style={{ background: p.color, color: textOn(p.color) }}
                aria-label={`Kleur van ${p.name}`}
              >
                {p.name.slice(0, 1).toUpperCase()}
              </button>
              <input
                defaultValue={p.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== p.name) void s.updatePerson(p.id, { name: v }); }}
                className="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1.5 font-medium outline-none focus:bg-white dark:focus:bg-stone-900"
              />
              <button
                disabled={i === 0}
                onClick={() => {
                  const prev = s.residents[i - 1];
                  void s.updatePerson(p.id, { sort: prev.sort });
                  void s.updatePerson(prev.id, { sort: p.sort === prev.sort ? p.sort + 1 : p.sort });
                }}
                className="btn-icon disabled:opacity-20"
                aria-label="Omhoog"
              >↑</button>
              <button
                onClick={() => { if (window.confirm(`${p.name} verwijderen als bewoner?`)) void s.updatePerson(p.id, { archived: true }); }}
                className="btn-icon text-stone-400 hover:text-red-500"
                aria-label={`${p.name} verwijderen`}
              >
                <IconTrash width={18} height={18} />
              </button>
            </div>
            {editing === p.id && (
              <div className="mt-2 flex flex-wrap gap-2 px-1 pb-1">
                {PERSON_COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => { void s.updatePerson(p.id, { color: c }); setEditing(null); }}
                    className={`size-8 rounded-full ring-offset-2 ring-offset-stone-50 dark:ring-offset-stone-800 ${p.color === c ? 'ring-2 ring-stone-900 dark:ring-white' : ''}`}
                    style={{ background: c }}
                    aria-label={`Kleur ${c}`}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {s.role === 'admin' && (
      <form onSubmit={add} className="mt-2 flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nieuwe bewoner" className="input flex-1" />
        <button type="submit" disabled={!name.trim()} className="btn-primary px-3" aria-label="Bewoner toevoegen"><IconPlus /></button>
      </form>
      )}
    </Section>
  );
}

function Access() {
  const s = useStore();
  const [list, setList] = useState<AllowedEmail[] | null>(null);
  const [email, setEmail] = useState('');
  const [personId, setPersonId] = useState('');
  const [busy, setBusy] = useState(false);
  const [myEmail, setMyEmail] = useState<string | null>(null);
  /** adressen met een account; null = nog niet geladen */
  const [accounts, setAccounts] = useState<Set<string> | null>(null);
  const [created, setCreated] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  const load = async () => {
    const [{ data, error }, members] = await Promise.all([
      supabase.from('allowed_emails').select('*').eq('household_id', s.household.id).order('created_at'),
      supabase.from('members').select('email').eq('household_id', s.household.id),
    ]);
    if (error) return s.showToast(errorMessage(error));
    setList(data as AllowedEmail[]);
    if (!members.error) setAccounts(new Set((members.data as { email: string | null }[]).flatMap((m) => (m.email ? [m.email] : []))));
  };

  useEffect(() => {
    void load();
    void supabase.auth.getUser().then(({ data }) => setMyEmail(data.user?.email?.toLowerCase() ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.household.id]);

  const createAccount = async (mail: string) => {
    const password = temporaryPassword();
    setBusy(true);
    setFailed(null);
    setCreated(null);
    setCopied(false);
    try {
      await createAccountFor(mail, password);
      setCreated({ email: mail, password });
    } catch (err) {
      setFailed(accountError(err));
    }
    setBusy(false);
    void load();
  };

  const message = created
    ? `Je kunt nu in onze Commune-app: ${location.origin}${location.pathname}\nE-mail: ${created.email}\nTijdelijk wachtwoord: ${created.password}\nKies na het inloggen een eigen wachtwoord bij Instellingen → Wachtwoord.`
    : '';

  const add = async (e: FormEvent) => {
    e.preventDefault();
    const mail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return s.showToast('Dat is geen geldig e-mailadres');
    setBusy(true);
    const { error } = await supabase.from('allowed_emails').insert({ email: mail, household_id: s.household.id, person_id: personId || null });
    setBusy(false);
    if (error) return s.showToast(/duplicate|unique/i.test(error.message) ? 'Dit adres staat al op de lijst' : errorMessage(error));
    setEmail('');
    setPersonId('');
    await createAccount(mail);
  };

  const update = async (a: AllowedEmail, patch: Partial<AllowedEmail>) => {
    const { error } = await supabase.from('allowed_emails').update(patch).eq('email', a.email);
    if (error) return s.showToast(errorMessage(error));
    void load();
  };

  const remove = async (a: AllowedEmail) => {
    if (!window.confirm(`Toegang van ${a.email} intrekken?`)) return;
    const { error } = await supabase.rpc('revoke_access', { p_email: a.email });
    if (error) return s.showToast(errorMessage(error));
    if (created?.email === a.email) setCreated(null);
    void load();
  };

  return (
    <Section title="Toegang" hint="Voeg een e-mailadres toe en je krijgt een tijdelijk wachtwoord om door te geven. Daarmee kan je huisgenoot meteen inloggen.">
      <div className="space-y-2">
        {list?.map((a) => {
          const isMe = a.email === myEmail;
          return (
            <div key={a.email} className="rounded-2xl bg-stone-50 p-3 dark:bg-stone-800/60">
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-medium">{a.email}{isMe && <span className="ml-1 text-stone-500">(jij)</span>}</span>
                {!isMe && (
                  <button onClick={() => void remove(a)} className="btn-icon size-8 text-stone-400 hover:text-red-500" aria-label={`Toegang van ${a.email} intrekken`}>
                    <IconTrash width={16} height={16} />
                  </button>
                )}
              </div>
              <div className="mt-2 flex gap-2">
                <select value={a.person_id ?? ''} onChange={(e) => void update(a, { person_id: e.target.value || null })} className="input min-w-0 flex-1 py-1.5">
                  <option value="">Geen bewoner gekoppeld</option>
                  {s.residents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <select value={a.role} disabled={isMe} onChange={(e) => void update(a, { role: e.target.value as AllowedEmail['role'] })} className="input w-36 py-1.5">
                  <option value="member">Lid</option>
                  <option value="admin">Beheerder</option>
                </select>
              </div>
              {accounts && !accounts.has(a.email) && (
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-sm text-stone-500">Nog geen account</span>
                  <button type="button" disabled={busy} onClick={() => void createAccount(a.email)} className="btn-secondary px-3 py-1.5 text-sm">Account maken</button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <form onSubmit={add} className="mt-3 space-y-2 rounded-2xl border border-dashed border-stone-300 p-3 dark:border-stone-700">
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="naam@voorbeeld.nl" className="input" autoComplete="off" />
        <div className="flex gap-2">
          <select value={personId} onChange={(e) => setPersonId(e.target.value)} className="input flex-1">
            <option value="">Bewoner (optioneel)</option>
            {s.residents.filter((p) => !p.user_id && !list?.some((a) => a.person_id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <button type="submit" disabled={busy || !email.trim()} className="btn-primary gap-1.5 px-4"><IconUserPlus width={18} height={18} /> Toevoegen</button>
        </div>
      </form>
      {failed && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{failed}</p>}
      {created && (
        <div role="status" className="mt-3 rounded-2xl bg-accent-50 p-4 dark:bg-accent-950/50">
          <p className="font-medium">Account gemaakt</p>
          <p className="mt-0.5 truncate text-sm text-stone-600 dark:text-stone-300">{created.email}</p>
          <p className="mt-3 text-xs text-stone-500">Tijdelijk wachtwoord</p>
          <p className="font-mono text-xl font-semibold tracking-wide select-all">{created.password}</p>
          <button type="button" onClick={() => void copy(message, () => setCopied(true))} className="btn-primary mt-3 w-full gap-2 py-2.5">
            <IconCopy width={16} height={16} /> {copied ? 'Gekopieerd!' : 'Bericht kopiëren'}
          </button>
          <p className="mt-2 text-xs text-stone-500">Je ziet dit wachtwoord alleen nu. Kopieer het bericht en stuur het door.</p>
        </div>
      )}
    </Section>
  );
}

function Password() {
  const s = useStore();
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return s.showToast('Kies een wachtwoord van minstens 8 tekens');
    if (password !== repeat) return s.showToast('De wachtwoorden zijn niet gelijk');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return s.showToast(errorMessage(error));
    setPassword('');
    setRepeat('');
    s.showToast('Wachtwoord gewijzigd');
  };

  return (
    <Section title="Wachtwoord">
      <form onSubmit={save} className="space-y-2">
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Nieuw wachtwoord (min. 8 tekens)" className="input" />
        <input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} placeholder="Herhaal nieuw wachtwoord" className="input" />
        <button type="submit" disabled={busy || !password} className="btn-secondary w-full py-2.5">{busy ? 'Opslaan…' : 'Wachtwoord wijzigen'}</button>
      </form>
    </Section>
  );
}

function CalendarFeed() {
  const s = useStore();
  const [token, setToken] = useState<CalendarToken | null | undefined>(undefined);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void supabase.from('calendar_tokens').select('*').eq('household_id', s.household.id).limit(1).then(({ data }) => {
      setToken((data?.[0] as CalendarToken | undefined) ?? null);
    });
  }, [s.household.id]);

  const create = async () => {
    const { data, error } = await supabase.from('calendar_tokens').insert({ household_id: s.household.id }).select().single();
    if (error) return s.showToast(errorMessage(error));
    setToken(data as CalendarToken);
  };

  const revoke = async () => {
    if (!token || !window.confirm('Link intrekken? Agenda-abonnementen met deze link stoppen dan.')) return;
    const { error } = await supabase.from('calendar_tokens').delete().eq('token', token.token);
    if (error) return s.showToast(errorMessage(error));
    setToken(null);
  };

  const https = token ? `${icsBaseUrl}?token=${token.token}` : '';
  const webcal = https.replace(/^https?:/, 'webcal:');

  return (
    <Section title="Agenda op iPhone" hint="Abonneer je op de gedeelde agenda (Betty, logés, vergaderingen, afspraken). Wijzigen doe je hier in de app.">
      {token === undefined ? null : !token ? (
        <button onClick={() => void create()} className="btn-secondary w-full gap-2 py-3"><IconCalendar width={18} height={18} /> Persoonlijke agendalink maken</button>
      ) : (
        <div className="space-y-2">
          <a href={webcal} className="btn-primary w-full gap-2 py-3"><IconCalendar width={18} height={18} /> Abonneren in Agenda</a>
          <div className="flex gap-2">
            <button onClick={() => void copy(https, () => setCopied(true))} className="btn-secondary flex-1 gap-2 py-2.5">
              <IconCopy width={16} height={16} /> {copied ? 'Gekopieerd!' : 'Link kopiëren'}
            </button>
            <button onClick={() => void revoke()} className="btn-secondary px-4 py-2.5 text-red-600 dark:text-red-400">Intrekken</button>
          </div>
          <div className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-600 dark:bg-stone-800/60 dark:text-stone-300">
            <p>Tik op <b>Abonneren in Agenda</b> en bevestig. Werkt dat niet, doe het dan zo:</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li>Tik hierboven op <b>Link kopiëren</b>.</li>
              <li>Open de app <b>Agenda</b> en tik op de knop <b>Agenda’s</b>.</li>
              <li>Tik op <b>Nieuwe agenda</b> en dan op <b>Voeg agenda met abonnement toe</b>.</li>
              <li>Plak de link en tik op <b>Zoek</b> (op oudere iPhones <b>Abonneer</b>).</li>
              <li>Kies een naam en kleur en rond af met <b>Gereed</b> of <b>Voeg toe</b>.</li>
            </ol>
          </div>
          <p className="text-xs text-stone-500">De link is geheim: deel hem niet.</p>
        </div>
      )}
    </Section>
  );
}

function HouseholdName() {
  const s = useStore();
  return (
    <Section title="Huishouden">
      <input
        defaultValue={s.household.name}
        onBlur={(e) => { if (e.target.value.trim() !== s.household.name) void s.renameHousehold(e.target.value); }}
        className="input"
      />
    </Section>
  );
}
