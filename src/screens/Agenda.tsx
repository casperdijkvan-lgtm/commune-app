import { useMemo, useState } from 'react';
import { IconBed, IconCalendar, IconCar, IconPlus, IconStar, IconUsers } from '../components/Icons';
import { Empty, NewTag } from '../components/ui';
import { addDays, dayLong, today } from '../lib/dates';
import { eventEndDate, eventStartDate, eventTitle, eventWhen, isUpcoming, KIND_COLOR, KIND_LABEL, sortEvents } from '../lib/events';
import { useNewItems } from '../lib/seen';
import { useStore } from '../lib/store';
import type { CalEvent, EventKind } from '../lib/types';

type Filter = 'alles' | EventKind;

export function KindIcon({ kind, size = 16 }: { kind: EventKind; size?: number }) {
  if (kind === 'betty') return <IconCar width={size} height={size} />;
  if (kind === 'logeren') return <IconBed width={size} height={size} />;
  if (kind === 'vergadering') return <IconUsers width={size} height={size} />;
  return <IconStar width={size} height={size} />;
}

export function Agenda(props: { onOpenEvent(e: CalEvent): void; onNew(): void }) {
  const s = useStore();
  const isNew = useNewItems('agenda', s.events);
  const [filter, setFilter] = useState<Filter>('alles');
  const [showPast, setShowPast] = useState(false);

  const groups = useMemo(() => {
    const t = today();
    const list = s.events
      .filter((e) => filter === 'alles' || e.kind === filter)
      .filter((e) => (showPast ? !isUpcoming(e) : isUpcoming(e)))
      .sort(sortEvents);
    if (showPast) list.reverse();
    const map = new Map<string, CalEvent[]>();
    for (const e of list) {
      // Lopende afspraken verschijnen onder vandaag
      const start = eventStartDate(e);
      const key = !showPast && start < t ? t : start;
      map.set(key, [...(map.get(key) ?? []), e]);
    }
    return [...map.entries()];
  }, [s.events, filter, showPast]);

  const filters: { value: Filter; label: string }[] = [
    { value: 'alles', label: 'Alles' },
    { value: 'betty', label: 'Betty' },
    { value: 'logeren', label: 'Logeren' },
    { value: 'vergadering', label: 'Vergadering' },
    { value: 'algemeen', label: 'Algemeen' },
  ];

  const t = today();
  const label = (d: string) => (d === t ? 'Vandaag' : d === addDays(t, 1) ? 'Morgen' : dayLong(d));

  return (
    <div className="space-y-3 max-md:pb-16">
      {/* Even brede knoppen. De minimale breedte is die van het langste label, in rem: bij grote tekst komen er rijen bij. */}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(3.5rem,1fr))] gap-1 pb-1 min-[360px]:grid-cols-[repeat(auto-fit,minmax(3.85rem,1fr))] min-[430px]:grid-cols-[repeat(auto-fit,minmax(4.7rem,1fr))] md:grid-cols-[repeat(auto-fill,6rem)] md:gap-1.5">
        {filters.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`h-9 rounded-full text-[0.5625rem] font-medium tracking-tight whitespace-nowrap transition min-[360px]:text-[0.65rem] min-[430px]:text-[0.8125rem] ${
              filter === f.value
                ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                : 'bg-white text-stone-600 ring-1 ring-black/5 dark:bg-stone-900 dark:text-stone-300 dark:ring-white/10'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {groups.length === 0 && (
        <Empty
          icon={<IconCalendar width={26} height={26} />}
          title={showPast ? 'Geen eerdere afspraken' : 'Nog niks gepland'}
          text={showPast ? undefined : 'Reserveer Betty, zet logés in de agenda of plan iets gezamenlijks.'}
        />
      )}

      {groups.map(([date, evs]) => (
        <section key={date}>
          <h3 className="mb-1 px-1 text-xs font-semibold text-stone-500 first-letter:uppercase">{label(date)}</h3>
          <div className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-black/5 dark:divide-stone-800 dark:bg-stone-900 dark:ring-white/10">
            {evs.map((e) => {
              const multiDay = eventStartDate(e) !== eventEndDate(e);
              // Begin en einde met datum én tijd is te lang voor naast de titel
              const longWhen = multiDay && !e.all_day;
              const when = eventWhen(e, multiDay ? undefined : date);
              const sub = [longWhen ? when : null, e.note].filter(Boolean).join(' · ');
              return (
                <button
                  key={e.id}
                  onClick={() => props.onOpenEvent(e)}
                  className="flex min-h-10 w-full items-center gap-2.5 px-2.5 py-1.5 text-left transition hover:bg-stone-50 active:bg-stone-100 dark:hover:bg-stone-800/60 dark:active:bg-stone-800"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full text-white" style={{ background: KIND_COLOR[e.kind] }}>
                    <KindIcon kind={e.kind} size={15} />
                    <span className="sr-only">{KIND_LABEL[e.kind]}</span>
                  </span>
                  {/* bij grote tekst komt de tijd onder de titel */}
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 leading-tight">
                    <span className="min-w-0 flex-[1_1_8rem]">
                      <span className="flex items-center gap-1.5 text-[0.9375rem] font-medium">
                        <span className="truncate">{eventTitle(e, s.persons)}</span>
                        {isNew(e) && isUpcoming(e) && <span className="shrink-0"><NewTag /></span>}
                      </span>
                      {sub && <span className="block truncate text-xs text-stone-500">{sub}</span>}
                    </span>
                    {!longWhen && <span className="shrink-0 text-[0.8125rem] text-stone-500 tabular-nums">{when}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <div className="pt-2 text-center">
        <button onClick={() => setShowPast(!showPast)} className="text-sm font-medium text-accent-700 dark:text-accent-400">
          {showPast ? 'Komende afspraken tonen' : 'Eerdere afspraken tonen'}
        </button>
      </div>

      <button
        onClick={props.onNew}
        className="fixed right-[var(--inset-r)] bottom-[calc(var(--chrome-bottom)+1rem)] z-30 grid size-14 place-items-center rounded-2xl bg-accent-600 text-white shadow-lg shadow-accent-900/20 transition hover:bg-accent-700 active:scale-95 md:hidden"
        aria-label="Nieuwe afspraak"
      >
        <IconPlus width={26} height={26} />
      </button>
    </div>
  );
}
