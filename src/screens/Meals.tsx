import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { IconCheck, IconClock, IconPlus, IconUserPlus, IconX } from '../components/Icons';
import { Sheet } from '../components/ui';
import { useWeek, WeekPager } from '../components/WeekPager';
import { textOn } from '../lib/colors';
import { addDays, dayMonth, today, weekDays, weekdayIndex, weekdayName, WEEKDAY_LETTERS } from '../lib/dates';
import { staysForDinner } from '../lib/events';
import { entryKey, useStore } from '../lib/store';
import type { MealStatus, Person } from '../lib/types';
import { MealSettings } from './MealSettings';

const NEXT: Record<MealStatus, MealStatus> = { ja: 'nee', nee: 'misschien', misschien: 'later', later: 'ja' };
const GUEST_NEXT: Record<MealStatus, MealStatus> = { ja: 'misschien', misschien: 'later', later: 'ja', nee: 'ja' };
const STATUS_LABEL: Record<MealStatus, string> = { ja: 'eet mee', nee: 'eet niet mee', misschien: 'misschien', later: 'later, bord bewaren' };

/** Alles rond mee-eten: rooster per week, gasten en het vaste weekpatroon. */
export function Meals() {
  const s = useStore();
  const week = useWeek();
  const { weekStart } = week;
  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const t = today();
  const { ensureRange } = s;

  useEffect(() => { ensureRange(weekStart, addDays(weekStart, 6)); }, [weekStart, ensureRange]);

  const cols = `30px repeat(${s.residents.length}, minmax(0, 1fr)) 36px 1.625rem`;

  return (
    <>
      <WeekPager
        week={week}
        action={
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="ml-1 inline-flex h-9 items-center rounded-full px-3 text-sm font-medium text-stone-600 ring-1 ring-stone-300 transition hover:bg-white dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-900"
          >
            Vaste dagen
          </button>
        }
      >
        <div className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 dark:bg-stone-900 dark:ring-white/10">
          <div className="grid items-end gap-x-1 border-b border-stone-100 px-1.5 pt-1.5 pb-1 dark:border-stone-800" style={{ gridTemplateColumns: cols }}>
            <span />
            {s.residents.map((p) => (
              <span key={p.id} className="truncate text-center text-[0.65625rem] font-semibold tracking-tight" style={{ color: p.color }} title={p.name}>{p.name}</span>
            ))}
            <span className="text-center text-[0.6875rem] font-semibold text-accent-700 dark:text-accent-400">Gast</span>
            <span className="text-right text-[0.6875rem] font-medium text-stone-500">Eten</span>
          </div>
          {days.map((d) => <DayRow key={d} date={d} cols={cols} isToday={d === t} isPast={d < t} />)}
        </div>
        <p className="mt-3 text-center text-xs text-stone-500">Tik om te wisselen: ✓ ja → – nee → ? misschien → 🕒 later (bord bewaren)</p>
      </WeekPager>

      <Sheet open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Mee-eten instellen">
        <MealSettings />
      </Sheet>
    </>
  );
}

// ─── Dag ────────────────────────────────────────────────────────────────────

function DayRow(props: { date: string; cols: string; isToday: boolean; isPast: boolean }) {
  const { date } = props;
  const s = useStore();
  const wd = weekdayIndex(date);
  const [adding, setAdding] = useState(false);

  const residentStatus = s.residents.map((p) => ({ person: p, status: s.statusFor(p, date, wd) }));
  const guestEntries = s.persons
    .filter((p) => !p.is_resident)
    .map((p) => ({ person: p, entry: s.entries.get(entryKey(date, p.id)) }))
    .filter((g) => g.entry && g.entry.status !== 'nee') as { person: Person; entry: { status: MealStatus } }[];

  const guestNames = new Set(guestEntries.map((g) => g.person.name.toLowerCase()));
  const logeSuggestions = s.events
    .filter((e) => staysForDinner(e, date) && e.guest_name && !guestNames.has(e.guest_name.toLowerCase()))
    .map((e) => e.guest_name!);
  const uniqueSuggestions = [...new Set(logeSuggestions)];

  const all = [...residentStatus.map((r) => r.status), ...guestEntries.map((g) => g.entry.status)];
  const eating = all.filter((x) => x === 'ja' || x === 'later').length;
  const maybe = all.filter((x) => x === 'misschien').length;
  const hasExtras = guestEntries.length + uniqueSuggestions.length > 0;

  return (
    <>
    <section
      className={`grid items-center gap-x-1 border-b border-stone-100 px-1.5 py-1.5 last:border-b-0 dark:border-stone-800 ${
        props.isToday ? 'bg-accent-50 dark:bg-accent-950/40' : ''
      } ${props.isPast ? 'bg-stone-200/70 dark:bg-black/50 [&>*]:opacity-50 [&>*]:grayscale' : ''}`}
      style={{ gridTemplateColumns: props.cols }}
      aria-label={`${weekdayName(date)} ${dayMonth(date)}${props.isPast ? ' (geweest)' : props.isToday ? ' (vandaag)' : ''}`}
    >
      <div className={`rounded-xl py-1.5 text-center ${props.isToday ? 'bg-accent-600 text-white ring-1 ring-accent-600' : props.isPast ? 'line-through' : ''}`}>
        <div className="text-sm leading-none font-semibold">{WEEKDAY_LETTERS[wd]}</div>
        <div className={`mt-0.5 text-[0.6875rem] leading-none tabular-nums ${props.isToday ? '' : 'text-stone-500'}`}>{date.slice(8).replace(/^0/, '')}</div>
      </div>

      {residentStatus.map(({ person, status }) => (
        <MealCell
          key={person.id}
          name={person.name}
          color={person.color}
          status={status}
          onClick={() => void s.setMeal(date, person.id, NEXT[status])}
        />
      ))}

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="grid h-9 w-full max-w-9 place-items-center justify-self-center rounded-full bg-accent-100 text-accent-700 transition active:scale-90 hover:bg-accent-200 dark:bg-accent-900/60 dark:text-accent-200"
        aria-label={`Gast toevoegen op ${weekdayName(date)}`}
        title="Gast toevoegen"
      >
        <IconUserPlus width={17} height={17} />
      </button>

      <div className="flex h-9 flex-col items-end justify-center leading-none whitespace-nowrap" aria-label={`${eating} eters${maybe ? `, ${maybe} misschien` : ''}`}>
        <div className="text-lg leading-none font-semibold tabular-nums">{eating}</div>
        {maybe > 0 && <div className="mt-px text-[0.625rem] leading-none font-medium text-stone-500">+{maybe}?</div>}
      </div>

      {hasExtras && (
        <div className="col-start-2 col-end-[-2] flex min-w-0 flex-wrap items-center gap-1 pt-1.5">
        {guestEntries.map(({ person, entry }) => (
          <MealChip
            key={person.id}
            name={person.name}
            color={person.color}
            status={entry.status}
            onClick={() => void s.setMeal(date, person.id, GUEST_NEXT[entry.status])}
          />
        ))}
        {uniqueSuggestions.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => void s.addGuest(date, name)}
            className="inline-flex h-7 max-w-full min-w-0 items-center gap-0.5 rounded-full border-[1.5px] border-dashed border-violet-300 px-1.5 text-xs font-medium text-violet-700 dark:border-violet-700 dark:text-violet-300"
            title={`${name} (logé) mee laten eten`}
          >
            <IconPlus width={11} height={11} className="shrink-0" /> <span className="truncate">{name}</span>
          </button>
        ))}
        </div>
      )}
    </section>

    {/* buiten de rij: een voorbije dag is doorschijnend en het venster zou dat erven */}
      <Sheet open={adding} onClose={() => setAdding(false)} title={`Extra eters · ${weekdayName(date)} ${dayMonth(date)}`}>
        {guestEntries.length > 0 && (
          <div className="mb-4 flex flex-wrap gap-1.5">
            {guestEntries.map(({ person, entry }) => (
              <MealChip
                key={person.id}
                name={person.name}
                color={person.color}
                status={entry.status}
                onClick={() => void s.setMeal(date, person.id, GUEST_NEXT[entry.status])}
                onRemove={() => void s.removeMeal(date, person.id)}
              />
            ))}
          </div>
        )}
        <GuestAdder exclude={guestNames} onAdd={(name) => void s.addGuest(date, name)} />
      </Sheet>
    </>
  );
}

function MealCell(props: { name: string; color: string; status: MealStatus; onClick(): void }) {
  const { color, status } = props;
  const style: CSSProperties =
    status === 'ja' ? { background: color, color: textOn(color), boxShadow: `0 2px 6px ${color}40` }
    : status === 'later' ? { background: `${color}2e`, color }
    : status === 'misschien' ? { background: `${color}0f`, color, borderColor: color }
    : {};
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`grid h-9 w-full max-w-9 select-none place-items-center justify-self-center rounded-full border-[1.5px] text-base font-semibold transition active:scale-90 ${
        status === 'misschien' ? 'border-dashed' : 'border-transparent'
      } ${status === 'nee' ? 'bg-stone-100 text-stone-400 dark:bg-stone-800 dark:text-stone-500' : ''}`}
      style={style}
      aria-label={`${props.name}: ${STATUS_LABEL[status]}`}
      title={`${props.name}: ${STATUS_LABEL[status]}`}
    >
      {status === 'ja' ? <IconCheck width={18} height={18} strokeWidth={3} />
        : status === 'later' ? <IconClock width={18} height={18} />
        : status === 'misschien' ? '?'
        : '–'}
    </button>
  );
}

function MealChip(props: { name: string; color: string; status: MealStatus; onClick(): void; onRemove?(): void }) {
  const { color, status } = props;
  let style: CSSProperties;
  let cls = 'inline-flex h-7 min-w-0 max-w-full select-none items-center gap-0.5 rounded-full text-xs font-medium transition active:scale-95';
  if (status === 'ja') {
    style = { background: color, color: textOn(color), borderColor: color };
    cls += ' border-[1.5px]';
  } else if (status === 'later') {
    style = { background: `${color}26`, color, borderColor: color };
    cls += ' border-[1.5px]';
  } else if (status === 'misschien') {
    style = { color, borderColor: color };
    cls += ' border-[1.5px] border-dashed';
  } else {
    style = {};
    cls += ' border-[1.5px] border-stone-200 text-stone-400 line-through dark:border-stone-700 dark:text-stone-500';
  }
  return (
    <span className={`${cls} ${props.onRemove ? 'pr-1 pl-2.5' : 'px-2.5'}`} style={style}>
      <button type="button" onClick={props.onClick} className="inline-flex min-w-0 items-center gap-0.5" title={`${props.name}: ${STATUS_LABEL[status]}`}>
        {/* vaste breedte, zodat een andere status de regel niet laat verspringen */}
        <span className="grid w-3 shrink-0 place-items-center">
          {status === 'ja' ? <IconCheck width={12} height={12} strokeWidth={3} /> : status === 'later' ? <IconClock width={12} height={12} /> : status === 'misschien' ? '?' : '–'}
        </span>
        <span className="truncate">{props.name}</span>
      </button>
      {props.onRemove && (
        <button type="button" onClick={props.onRemove} className="grid size-5 place-items-center rounded-full opacity-70 hover:opacity-100" aria-label={`${props.name} verwijderen`}>
          <IconX width={11} height={11} />
        </button>
      )}
    </span>
  );
}

function GuestAdder(props: { exclude: Set<string>; onAdd(name: string): void }) {
  const s = useStore();
  const [name, setName] = useState('');
  const q = name.trim().toLowerCase();
  const suggestions = s.guests
    .filter((g) => !props.exclude.has(g.name.toLowerCase()) && (!q || g.name.toLowerCase().includes(q)))
    .slice(0, 8);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    props.onAdd(name);
    setName('');
  };

  return (
    <div>
      <form onSubmit={submit} className="flex gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Naam van gast"
          className="input min-w-0 flex-1"
          enterKeyHint="done"
        />
        <button type="submit" className="btn-primary shrink-0" disabled={!name.trim()}>Toevoegen</button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-4">
        <p className="mb-2 text-sm font-medium text-stone-600 dark:text-stone-400">Eerdere gasten</p>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => props.onAdd(g.name)}
              className="inline-flex h-9 items-center gap-1 rounded-full bg-white px-3 text-sm ring-1 ring-stone-200 hover:ring-accent-400 dark:bg-stone-900 dark:ring-stone-700"
            >
              <IconPlus width={13} height={13} /> {g.name}
            </button>
          ))}
        </div>
        </div>
      )}
    </div>
  );
}
