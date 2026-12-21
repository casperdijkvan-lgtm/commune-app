import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { IconBed, IconCamera, IconCar, IconExpand, IconLeft, IconPlus, IconRight, IconStar, IconX, IconClock } from '../components/Icons';
import { Spinner } from '../components/ui';
import { textOn } from '../lib/colors';
import { addDays, dayMonth, isoWeekNumber, startOfWeek, today, weekDays, weekdayIndex, weekdayName, weekLabel } from '../lib/dates';
import { eventTitle, eventWhen, isOnDay, KIND_COLOR, sortEvents, staysForDinner } from '../lib/events';
import { entryKey, useStore } from '../lib/store';
import type { CalEvent, MealStatus, Person } from '../lib/types';

const NEXT: Record<MealStatus, MealStatus> = { ja: 'nee', nee: 'misschien', misschien: 'later', later: 'ja' };
const GUEST_NEXT: Record<MealStatus, MealStatus> = { ja: 'misschien', misschien: 'later', later: 'ja', nee: 'ja' };
const STATUS_LABEL: Record<MealStatus, string> = { ja: 'eet mee', nee: 'eet niet mee', misschien: 'misschien', later: 'later, bord bewaren' };

export function Week(props: { onOpenEvent(e: CalEvent): void }) {
  const s = useStore();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today()));
  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const t = today();
  const thisWeek = startOfWeek(t);
  const { ensureRange } = s;

  useEffect(() => { ensureRange(weekStart, addDays(weekStart, 6)); }, [weekStart, ensureRange]);

  const nextWeek = addDays(thisWeek, 7);
  const showSundayPrompt = weekdayIndex(t) === 6 && weekStart === thisWeek && !s.photos.has(nextWeek);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button className="btn-icon" onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Vorige week"><IconLeft /></button>
        <div className="text-center">
          <div className="text-[15px] font-semibold">Week {isoWeekNumber(weekStart)}</div>
          <div className="text-xs text-stone-500">{weekLabel(weekStart)}</div>
        </div>
        <button className="btn-icon" onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Volgende week"><IconRight /></button>
      </div>
      {weekStart !== thisWeek && (
        <div className="-mt-2 text-center">
          <button onClick={() => setWeekStart(thisWeek)} className="text-sm font-medium text-accent-700 dark:text-accent-400">Naar deze week</button>
        </div>
      )}

      {showSundayPrompt && <PhotoCard weekStart={nextWeek} prompt />}
      <PhotoCard weekStart={weekStart} />

      <p className="px-1 text-xs text-stone-500">Tik op een naam om te wisselen: ja → nee → misschien → later.</p>

      {days.map((d) => <DayCard key={d} date={d} isToday={d === t} isPast={d < t} onOpenEvent={props.onOpenEvent} />)}
    </div>
  );
}

// ─── Planbordfoto ───────────────────────────────────────────────────────────

function PhotoCard({ weekStart, prompt }: { weekStart: string; prompt?: boolean }) {
  const s = useStore();
  const photo = s.photos.get(weekStart);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { photoUrl } = s;

  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (photo) void photoUrl(photo.path).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [photo, photoUrl]);

  const pick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    await s.uploadPhoto(weekStart, f);
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  const fileInput = (
    <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files)} />
  );

  if (!photo || prompt) {
    return (
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className={`flex w-full items-center gap-4 rounded-3xl border-2 border-dashed p-4 text-left transition ${
          prompt
            ? 'border-accent-400 bg-accent-50 hover:bg-accent-100 dark:border-accent-700 dark:bg-accent-950/40'
            : 'border-stone-300 hover:border-accent-400 hover:bg-white dark:border-stone-700 dark:hover:bg-stone-900'
        }`}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-accent-700 shadow-sm dark:bg-stone-800 dark:text-accent-400">
          {busy ? <Spinner /> : <IconCamera width={24} height={24} />}
        </span>
        <span>
          <span className="block font-medium">{prompt ? 'Foto van het planbord voor volgende week' : 'Foto van het planbord toevoegen'}</span>
          <span className="block text-sm text-stone-500">
            {prompt ? `Week ${isoWeekNumber(weekStart)} begint morgen` : 'Eén foto per week, zichtbaar voor iedereen'}
          </span>
        </span>
        {fileInput}
      </button>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-stone-200 shadow-sm ring-1 ring-black/5 dark:bg-stone-800">
      {url ? (
        <button type="button" onClick={() => setZoom(true)} className="block w-full" aria-label="Foto vergroten">
          <img src={url} alt={`Planbord week ${isoWeekNumber(weekStart)}`} className="max-h-64 w-full object-cover" />
        </button>
      ) : (
        <div className="grid h-48 place-items-center"><Spinner /></div>
      )}
      <div className="absolute right-2 bottom-2 flex gap-2">
        <button type="button" onClick={() => setZoom(true)} className="chip-glass" aria-label="Vergroten"><IconExpand width={16} height={16} /></button>
        <button type="button" onClick={() => input.current?.click()} className="chip-glass" disabled={busy}>
          {busy ? <Spinner /> : <><IconCamera width={16} height={16} /> Vervangen</>}
        </button>
      </div>
      {fileInput}
      {zoom && url && <Lightbox url={url} onClose={() => setZoom(false)} />}
    </div>
  );
}

function Lightbox({ url, onClose }: { url: string; onClose(): void }) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black animate-fade">
      <div className="flex justify-end p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button onClick={onClose} className="grid size-10 place-items-center rounded-full bg-white/15 text-white" aria-label="Sluiten"><IconX /></button>
      </div>
      <div className={`flex-1 overflow-auto ${full ? '' : 'grid place-items-center'}`} onClick={() => setFull(!full)}>
        <img src={url} alt="Planbord" className={full ? 'max-w-none' : 'max-h-full max-w-full object-contain'} />
      </div>
      <p className="pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-white/60">Tik om in of uit te zoomen</p>
    </div>
  );
}

// ─── Dag ────────────────────────────────────────────────────────────────────

function DayCard(props: { date: string; isToday: boolean; isPast: boolean; onOpenEvent(e: CalEvent): void }) {
  const { date } = props;
  const s = useStore();
  const wd = weekdayIndex(date);
  const [adding, setAdding] = useState(false);

  const residentStatus = s.residents.map((p) => ({ person: p, status: s.statusFor(p, date, wd) }));
  const guestEntries = s.persons
    .filter((p) => !p.is_resident)
    .map((p) => ({ person: p, entry: s.entries.get(entryKey(date, p.id)) }))
    .filter((g) => g.entry && g.entry.status !== 'nee') as { person: Person; entry: { status: MealStatus } }[];

  const dayEvents = s.events.filter((e) => isOnDay(e, date)).sort(sortEvents);
  const guestNames = new Set(guestEntries.map((g) => g.person.name.toLowerCase()));
  const logeSuggestions = s.events
    .filter((e) => staysForDinner(e, date) && e.guest_name && !guestNames.has(e.guest_name.toLowerCase()))
    .map((e) => e.guest_name!);
  const uniqueSuggestions = [...new Set(logeSuggestions)];

  const all = [...residentStatus.map((r) => r.status), ...guestEntries.map((g) => g.entry.status)];
  const eating = all.filter((x) => x === 'ja' || x === 'later').length;
  const maybe = all.filter((x) => x === 'misschien').length;

  return (
    <section
      className={`rounded-3xl bg-white p-4 shadow-sm ring-1 transition dark:bg-stone-900 ${
        props.isToday ? 'ring-2 ring-accent-500' : 'ring-black/5 dark:ring-white/10'
      } ${props.isPast ? 'opacity-70' : ''}`}
    >
      <header className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold capitalize">{weekdayName(date)}</h3>
            {props.isToday && <span className="rounded-full bg-accent-600 px-2 py-0.5 text-[11px] font-semibold text-white">Vandaag</span>}
          </div>
          <div className="text-sm text-stone-500">{dayMonth(date)}</div>
        </div>
        <div className="text-right leading-none" aria-label={`${eating} eters${maybe ? `, ${maybe} misschien` : ''}`}>
          <span className="text-3xl font-semibold tabular-nums">{eating}</span>
          {maybe > 0 && <span className="ml-1 text-sm font-medium text-stone-500">+{maybe}?</span>}
          <div className="mt-1 text-[11px] tracking-wide text-stone-500 uppercase">eters</div>
        </div>
      </header>

      <div className="flex flex-wrap gap-1.5">
        {residentStatus.map(({ person, status }) => (
          <MealChip
            key={person.id}
            name={person.name}
            color={person.color}
            status={status}
            onClick={() => void s.setMeal(date, person.id, NEXT[status])}
          />
        ))}
        {guestEntries.map(({ person, entry }) => (
          <MealChip
            key={person.id}
            name={person.name}
            color={person.color}
            status={entry.status}
            guest
            onClick={() => void s.setMeal(date, person.id, GUEST_NEXT[entry.status])}
            onRemove={() => void s.removeMeal(date, person.id)}
          />
        ))}
        {uniqueSuggestions.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => void s.addGuest(date, name)}
            className="inline-flex h-9 items-center gap-1 rounded-full border-2 border-dashed border-violet-300 px-3 text-sm font-medium text-violet-700 dark:border-violet-700 dark:text-violet-300"
          >
            <IconPlus width={14} height={14} /> {name} <span className="font-normal opacity-70">(logé)</span>
          </button>
        ))}
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-stone-500 ring-1 ring-stone-200 hover:bg-stone-50 dark:ring-stone-700 dark:hover:bg-stone-800"
          >
            <IconPlus width={14} height={14} /> gast
          </button>
        )}
      </div>

      {adding && (
        <GuestAdder
          exclude={guestNames}
          onAdd={(name) => void s.addGuest(date, name)}
          onClose={() => setAdding(false)}
        />
      )}

      {dayEvents.length > 0 && (
        <ul className="mt-3 space-y-1 border-t border-stone-100 pt-3 dark:border-stone-800">
          {dayEvents.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => props.onOpenEvent(e)}
                className="flex w-full items-center gap-2.5 rounded-xl px-1 py-1 text-left text-sm hover:bg-stone-50 dark:hover:bg-stone-800"
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-lg text-white" style={{ background: KIND_COLOR[e.kind] }}>
                  {e.kind === 'betty' ? <IconCar width={15} height={15} /> : e.kind === 'logeren' ? <IconBed width={15} height={15} /> : <IconStar width={15} height={15} />}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{eventTitle(e, s.persons)}</span>
                <span className="shrink-0 text-stone-500 tabular-nums">{eventWhen(e, date)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MealChip(props: { name: string; color: string; status: MealStatus; guest?: boolean; onClick(): void; onRemove?(): void }) {
  const { color, status } = props;
  let style: CSSProperties;
  let cls = 'inline-flex h-9 select-none items-center gap-1 rounded-full text-sm font-medium transition active:scale-95';
  if (status === 'ja') {
    style = { background: color, color: textOn(color), borderColor: color };
    cls += ' border-2';
  } else if (status === 'later') {
    style = { background: `${color}26`, color, borderColor: color };
    cls += ' border-2';
  } else if (status === 'misschien') {
    style = { color, borderColor: color };
    cls += ' border-2 border-dashed';
  } else {
    style = {};
    cls += ' border-2 border-stone-200 text-stone-400 line-through dark:border-stone-700 dark:text-stone-500';
  }
  return (
    <span className={`${cls} ${props.onRemove ? 'pr-1 pl-3' : 'px-3'}`} style={style}>
      <button type="button" onClick={props.onClick} className="inline-flex items-center gap-1" title={`${props.name}: ${STATUS_LABEL[status]}`}>
        {status === 'later' && <IconClock width={14} height={14} />}
        {props.name}
        {status === 'misschien' && '?'}
      </button>
      {props.onRemove && (
        <button type="button" onClick={props.onRemove} className="grid size-6 place-items-center rounded-full opacity-70 hover:opacity-100" aria-label={`${props.name} verwijderen`}>
          <IconX width={13} height={13} />
        </button>
      )}
    </span>
  );
}

function GuestAdder(props: { exclude: Set<string>; onAdd(name: string): void; onClose(): void }) {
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
    <div className="mt-3 rounded-2xl bg-stone-50 p-2 dark:bg-stone-800/60">
      <form onSubmit={submit} className="flex gap-2">
        <input
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Naam van gast"
          className="input min-w-0 flex-1"
          enterKeyHint="done"
        />
        <button type="submit" className="btn-primary px-3" disabled={!name.trim()} aria-label="Gast toevoegen"><IconPlus /></button>
        <button type="button" onClick={props.onClose} className="btn-icon" aria-label="Sluiten"><IconX /></button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {suggestions.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => props.onAdd(g.name)}
              className="h-8 rounded-full bg-white px-3 text-sm ring-1 ring-stone-200 hover:ring-accent-400 dark:bg-stone-900 dark:ring-stone-700"
            >
              {g.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
