import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type TouchEvent } from 'react';
import { IconBed, IconCamera, IconCar, IconCheck, IconExpand, IconLeft, IconPlus, IconRight, IconStar, IconUserPlus, IconX, IconClock } from '../components/Icons';
import { Sheet, Spinner } from '../components/ui';
import { textOn } from '../lib/colors';
import { addDays, dayMonth, isoWeekNumber, startOfWeek, today, weekDays, weekdayIndex, weekdayName, weekLabel, WEEKDAY_LETTERS } from '../lib/dates';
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

  const [photoOpen, setPhotoOpen] = useState(false);
  const hasPhoto = s.photos.has(weekStart);
  const cols = `1.625rem repeat(${s.residents.length}, minmax(0, 1fr)) 1.875rem 1.625rem`;

  // Vegen: naar links = volgende week, naar rechts = vorige week
  const [direction, setDirection] = useState<'next' | 'prev' | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const shiftWeek = (n: 1 | -1) => {
    setDirection(n === 1 ? 'next' : 'prev');
    setWeekStart((w) => addDays(w, 7 * n));
  };
  const onTouchStart = (e: TouchEvent) => {
    const p = e.touches[0];
    const inDialog = (e.target as Element).closest('[role="dialog"]');
    // De schermranden zijn van iOS zelf (terug/vooruit)
    const atEdge = p.clientX < 20 || p.clientX > window.innerWidth - 20;
    touch.current = e.touches.length > 1 || inDialog || atEdge ? null : { x: p.clientX, y: p.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    e.preventDefault(); // geen tik op het vakje onder je vinger
    shiftWeek(dx < 0 ? 1 : -1);
  };

  return (
    <div
      className="flex flex-1 touch-pan-y touch-pinch-zoom flex-col gap-3"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => { touch.current = null; }}
    >
      <div className="flex items-center gap-1">
        <button className="btn-icon size-9" onClick={() => shiftWeek(-1)} aria-label="Vorige week"><IconLeft /></button>
        <button
          type="button"
          onClick={() => { setDirection(weekStart > thisWeek ? 'prev' : 'next'); setWeekStart(thisWeek); }}
          disabled={weekStart === thisWeek}
          className="min-w-0 flex-1 text-center leading-tight"
          aria-label={weekStart === thisWeek ? undefined : 'Naar deze week'}
        >
          <div className="text-[15px] font-semibold">Week {isoWeekNumber(weekStart)}</div>
          <div className="text-xs text-stone-500">
            {weekLabel(weekStart)}
            {weekStart !== thisWeek && <span className="font-medium text-accent-700 dark:text-accent-400"> · naar nu</span>}
          </div>
        </button>
        <button className="btn-icon size-9" onClick={() => shiftWeek(1)} aria-label="Volgende week"><IconRight /></button>
        <button
          type="button"
          onClick={() => setPhotoOpen(true)}
          className={`relative ml-1 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition ${
            hasPhoto
              ? 'bg-accent-600 text-white hover:bg-accent-700'
              : 'text-stone-600 ring-1 ring-stone-300 hover:bg-white dark:text-stone-300 dark:ring-stone-700 dark:hover:bg-stone-900'
          }`}
          aria-label={hasPhoto ? 'Foto van het planbord bekijken' : 'Foto van het planbord uploaden'}
        >
          <IconCamera width={17} height={17} /> Bord
          {showSundayPrompt && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-red-500 ring-2 ring-stone-50 dark:ring-stone-950" />}
        </button>
      </div>

      <div
        key={weekStart}
        className={`flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 motion-reduce:animate-none dark:bg-stone-900 dark:ring-white/10 ${
          direction === 'next' ? 'animate-week-next' : direction === 'prev' ? 'animate-week-prev' : ''
        }`}
      >
        <div className="grid items-end gap-x-1 border-b border-stone-100 px-1.5 pt-1.5 pb-1 dark:border-stone-800" style={{ gridTemplateColumns: cols }}>
          <span />
          {s.residents.map((p) => (
            <span key={p.id} className="truncate text-center text-[10.5px] font-semibold tracking-tight" style={{ color: p.color }} title={p.name}>{p.name}</span>
          ))}
          <span className="text-center text-[11px] font-semibold text-accent-700 dark:text-accent-400">Gast</span>
          <span className="text-right text-[11px] font-medium text-stone-500">Eten</span>
        </div>
        {days.map((d) => <DayRow key={d} date={d} cols={cols} isToday={d === t} isPast={d < t} onOpenEvent={props.onOpenEvent} />)}
      </div>

      <Sheet open={photoOpen} onClose={() => setPhotoOpen(false)} title={`Planbord week ${isoWeekNumber(weekStart)}`}>
        <div className="space-y-3">
          <PhotoCard weekStart={weekStart} />
          {showSundayPrompt && <PhotoCard weekStart={nextWeek} prompt />}
          <p className="text-center text-xs text-stone-500">Tik op een vakje in de week om te wisselen: ✓ ja → – nee → ? misschien → 🕒 later (bord bewaren). Met het paarse knopje achter een dag voeg je gasten toe.</p>
        </div>
      </Sheet>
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
          <img src={url} alt={`Planbord week ${isoWeekNumber(weekStart)}`} className="max-h-[60dvh] w-full object-contain" />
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

function DayRow(props: { date: string; cols: string; isToday: boolean; isPast: boolean; onOpenEvent(e: CalEvent): void }) {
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
  const hasExtras = guestEntries.length + uniqueSuggestions.length + dayEvents.length > 0;

  return (
    <>
    <section
      className={`grid items-center gap-x-1 border-b border-stone-100 px-1.5 py-1 last:border-b-0 dark:border-stone-800 ${
        props.isToday ? 'bg-accent-50 dark:bg-accent-950/40' : ''
      } ${props.isPast ? 'opacity-55' : ''}`}
      style={{ gridTemplateColumns: props.cols }}
      aria-label={`${weekdayName(date)} ${dayMonth(date)}`}
    >
      <div className={`text-center leading-tight ${props.isToday ? 'text-accent-700 dark:text-accent-400' : ''}`}>
        <div className="text-[13px] font-semibold">{WEEKDAY_LETTERS[wd]}</div>
        <div className="text-[11px] text-stone-500 tabular-nums">{date.slice(8).replace(/^0/, '')}</div>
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
        className="grid h-7 w-full place-items-center rounded-lg bg-accent-100 text-accent-700 transition active:scale-90 hover:bg-accent-200 dark:bg-accent-900/60 dark:text-accent-200"
        aria-label={`Gast toevoegen op ${weekdayName(date)}`}
        title="Gast toevoegen"
      >
        <IconUserPlus width={17} height={17} />
      </button>

      <div className="text-right leading-none" aria-label={`${eating} eters${maybe ? `, ${maybe} misschien` : ''}`}>
        <div className="text-lg leading-none font-semibold tabular-nums">{eating}</div>
        {maybe > 0 && <div className="mt-px text-[10px] leading-none font-medium text-stone-500">+{maybe}?</div>}
      </div>

      {hasExtras && (
        <div className="col-start-2 col-end-[-2] flex min-w-0 flex-wrap items-center gap-1 pt-0.5 pb-0.5">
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
            className="inline-flex h-6 max-w-full min-w-0 items-center gap-0.5 rounded-full border-[1.5px] border-dashed border-violet-300 px-1.5 text-xs font-medium text-violet-700 dark:border-violet-700 dark:text-violet-300"
            title={`${name} (logé) mee laten eten`}
          >
            <IconPlus width={11} height={11} className="shrink-0" /> <span className="truncate">{name}</span>
          </button>
        ))}
        {dayEvents.map((e) => (
          <button
            key={e.id}
            type="button"
            onClick={() => props.onOpenEvent(e)}
            className="inline-flex h-6 max-w-full min-w-0 items-center gap-1 rounded-full pr-2 pl-1.5 text-xs font-medium text-white"
            style={{ background: KIND_COLOR[e.kind] }}
            aria-label={`${eventTitle(e, s.persons)} · ${eventWhen(e, date)}`}
            title={`${eventTitle(e, s.persons)} · ${eventWhen(e, date)}`}
          >
            {e.kind === 'betty' ? <IconCar width={13} height={13} /> : e.kind === 'logeren' ? <IconBed width={13} height={13} /> : <IconStar width={13} height={13} />}
            <span className="truncate">{eventTitle(e, s.persons)}</span>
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
    status === 'ja' ? { background: color, color: textOn(color), borderColor: color }
    : status === 'later' ? { background: `${color}26`, color, borderColor: color }
    : status === 'misschien' ? { color, borderColor: color }
    : {};
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={`grid h-7 w-full select-none place-items-center rounded-lg border-2 text-sm font-semibold transition active:scale-90 ${
        status === 'misschien' ? 'border-dashed' : ''
      } ${status === 'nee' ? 'border-stone-200 text-stone-300 dark:border-stone-700 dark:text-stone-600' : ''}`}
      style={style}
      aria-label={`${props.name}: ${STATUS_LABEL[status]}`}
      title={`${props.name}: ${STATUS_LABEL[status]}`}
    >
      {status === 'ja' ? <IconCheck width={16} height={16} strokeWidth={3} />
        : status === 'later' ? <IconClock width={15} height={15} />
        : status === 'misschien' ? '?'
        : '–'}
    </button>
  );
}

function MealChip(props: { name: string; color: string; status: MealStatus; onClick(): void; onRemove?(): void }) {
  const { color, status } = props;
  let style: CSSProperties;
  let cls = 'inline-flex h-6 min-w-0 max-w-full select-none items-center gap-0.5 rounded-full text-xs font-medium transition active:scale-95';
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
    <span className={`${cls} ${props.onRemove ? 'pr-0.5 pl-2' : 'px-2'}`} style={style}>
      <button type="button" onClick={props.onClick} className="inline-flex min-w-0 items-center gap-0.5" title={`${props.name}: ${STATUS_LABEL[status]}`}>
        {status === 'later' && <IconClock width={12} height={12} />}
        <span className="truncate">{props.name}</span>
        {status === 'misschien' && '?'}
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
