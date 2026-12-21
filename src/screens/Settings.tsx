import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { IconCalendar, IconCopy, IconLink, IconLogout, IconPlus, IconTrash, IconUserPlus } from '../components/Icons';
import { Sheet } from '../components/ui';
import { PERSON_COLORS, textOn } from '../lib/colors';
import { WEEKDAY_LETTERS } from '../lib/dates';
import { useStore } from '../lib/store';
import { errorMessage, icsBaseUrl, supabase } from '../lib/supabase';
import type { CalendarToken, MealStatus, Person } from '../lib/types';

const NEXT: Record<MealStatus, MealStatus> = { ja: 'nee', nee: 'misschien', misschien: 'later', later: 'ja' };
const SHORT: Record<MealStatus, string> = { ja: '✓', nee: '✕', misschien: '?', later: '⏱' };

function Section(props: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section className="mb-7">
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">{props.title}</h3>
      {props.hint && <p className="mb-3 text-sm text-stone-500">{props.hint}</p>}
      <div className={props.hint ? '' : 'mt-2'}>{props.children}</div>
    </section>
  );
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
      <Patterns />
      <Guests />
      {s.role === 'admin' && <Invite />}
      <CalendarFeed />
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
    <Section title="Bewoners" hint="De vaste mee-eters. Een account is niet nodig.">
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
      <form onSubmit={add} className="mt-2 flex gap-2">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nieuwe bewoner" className="input flex-1" />
        <button type="submit" disabled={!name.trim()} className="btn-primary px-3" aria-label="Bewoner toevoegen"><IconPlus /></button>
      </form>
    </Section>
  );
}

function Patterns() {
  const s = useStore();
  return (
    <Section title="Vast weekpatroon" hint="Standaard mee-eten per weekdag. Per datum pas je het aan in de week. Tik om te wisselen.">
      <div className="overflow-x-auto rounded-2xl bg-stone-50 p-3 dark:bg-stone-800/60">
        <table className="w-full border-separate border-spacing-1 text-center text-sm">
          <thead>
            <tr>
              <th />
              {WEEKDAY_LETTERS.map((d) => <th key={d} className="font-medium text-stone-500">{d}</th>)}
            </tr>
          </thead>
          <tbody>
            {s.residents.map((p) => (
              <tr key={p.id}>
                <td className="pr-2 text-left font-medium whitespace-nowrap">{p.name}</td>
                {WEEKDAY_LETTERS.map((_, i) => {
                  const st: MealStatus = p.pattern?.[i] ?? 'ja';
                  return (
                    <td key={i}>
                      <button
                        onClick={() => {
                          const pattern = [...(p.pattern ?? Array(7).fill('ja'))] as MealStatus[];
                          pattern[i] = NEXT[st];
                          void s.updatePerson(p.id, { pattern });
                        }}
                        className={`size-9 rounded-xl text-sm font-semibold transition ${st === 'nee' ? 'bg-stone-200 text-stone-400 dark:bg-stone-700' : ''}`}
                        style={st === 'nee' ? undefined : st === 'ja' ? { background: p.color, color: textOn(p.color) } : { border: `2px dashed ${p.color}`, color: p.color }}
                        aria-label={`${p.name} ${WEEKDAY_LETTERS[i]}: ${st}`}
                      >
                        {SHORT[st]}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function Guests() {
  const s = useStore();
  if (!s.guests.length) return null;
  return (
    <Section title="Onthouden gasten" hint="Namen die eerder hebben meegegeten. Ze verschijnen als suggestie.">
      <div className="flex flex-wrap gap-2">
        {s.guests.map((g) => (
          <span key={g.id} className="inline-flex h-9 items-center gap-1 rounded-full bg-stone-100 pr-1 pl-3 text-sm dark:bg-stone-800">
            {g.name}
            <button onClick={() => void s.updatePerson(g.id, { archived: true })} className="grid size-7 place-items-center rounded-full text-stone-400 hover:text-red-500" aria-label={`${g.name} vergeten`}>×</button>
          </span>
        ))}
      </div>
    </Section>
  );
}

function Invite() {
  const s = useStore();
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = code ? `${location.origin}${location.pathname}#/join/${code}` : '';

  const create = async () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const c = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
    const { error } = await supabase.from('invites').insert({ code: c, household_id: s.household.id });
    if (error) return s.showToast(errorMessage(error));
    setCode(c);
  };

  const share = async () => {
    if (navigator.share) {
      try { await navigator.share({ title: s.household.name, text: `Doe mee in ${s.household.name}`, url: link }); return; } catch { /* geannuleerd */ }
    }
    await copy(link, () => setCopied(true));
  };

  return (
    <Section title="Uitnodigen" hint="Nieuwe huisgenoot? Stuur een link. Die is 14 dagen geldig.">
      {!code ? (
        <button onClick={() => void create()} className="btn-secondary w-full gap-2 py-3"><IconUserPlus width={18} height={18} /> Uitnodigingslink maken</button>
      ) : (
        <div className="rounded-2xl bg-accent-50 p-4 dark:bg-accent-950/40">
          <div className="text-sm text-stone-600 dark:text-stone-400">Code</div>
          <div className="text-2xl font-semibold tracking-[0.2em]">{code}</div>
          <div className="mt-1 truncate text-xs text-stone-500">{link}</div>
          <button onClick={() => void share()} className="btn-primary mt-3 w-full gap-2 py-2.5">
            <IconLink width={18} height={18} /> {copied ? 'Gekopieerd!' : 'Link delen'}
          </button>
        </div>
      )}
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
    <Section title="Agenda op iPhone en Mac" hint="Abonneer je op de gedeelde agenda (Betty, logés, afspraken). Wijzigen doe je hier in de app.">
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
          <p className="text-xs text-stone-500">Op de Mac: Agenda → Archief → Nieuw agenda-abonnement, en plak de link. De link is geheim: deel hem niet.</p>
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
