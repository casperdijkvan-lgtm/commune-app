import { useEffect, useState, type FormEvent } from 'react';
import { IconTrash } from '../components/Icons';
import { Field, Segmented, Sheet } from '../components/ui';
import { addDays, isoToLocalDate, isoToLocalTime, localToISO, today } from '../lib/dates';
import { bettyConflicts, eventTitle, eventWhen, MEETING_TITLE } from '../lib/events';
import { useStore, type EventDraft } from '../lib/store';
import type { CalEvent, EventKind } from '../lib/types';

/** Voorgestelde tijden bij een nieuwe afspraak; vergaderen doen we 's avonds */
const defaultTimes = (kind: EventKind) =>
  kind === 'vergadering' ? { startTime: '20:00', endTime: '22:00' } : { startTime: '10:00', endTime: '12:00' };

/** Datum met de tijd ernaast; bij grote tekst komt de tijd eronder */
const DATE_TIME = 'flex flex-wrap gap-3 *:first:flex-[1_1_8rem] *:last:flex-[0_1_7rem]';

interface Form {
  kind: EventKind;
  title: string;
  allDay: boolean;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  personId: string;
  guestName: string;
  note: string;
}

function initialForm(ev: CalEvent | null, kind: EventKind, date?: string): Form {
  const d = date ?? today();
  if (!ev) {
    return {
      kind, title: '', allDay: kind === 'logeren', startDate: d, endDate: kind === 'logeren' ? addDays(d, 1) : d,
      ...defaultTimes(kind), personId: '', guestName: '', note: '',
    };
  }
  return {
    kind: ev.kind,
    title: ev.title ?? '',
    allDay: ev.all_day,
    startDate: ev.all_day ? ev.start_date! : isoToLocalDate(ev.starts_at!),
    endDate: ev.all_day ? ev.end_date! : isoToLocalDate(ev.ends_at!),
    startTime: ev.all_day ? '10:00' : isoToLocalTime(ev.starts_at!),
    endTime: ev.all_day ? '12:00' : isoToLocalTime(ev.ends_at!),
    personId: ev.person_id ?? '',
    guestName: ev.guest_name ?? '',
    note: ev.note ?? '',
  };
}

export function EventSheet(props: { open: boolean; event: CalEvent | null; onClose(): void }) {
  const s = useStore();
  const [f, setF] = useState<Form>(() => initialForm(props.event, 'betty'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (props.open) {
      setF(initialForm(props.event, 'betty'));
      setError(null);
    }
  }, [props.open, props.event]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const setKind = (kind: EventKind) =>
    setF((prev) => ({
      ...prev,
      // alleen tijden vervangen die nog niet zijn aangepast
      ...(!props.event && prev.startTime === defaultTimes(prev.kind).startTime && prev.endTime === defaultTimes(prev.kind).endTime ? defaultTimes(kind) : null),
      kind,
      allDay: kind === 'logeren' ? true : kind === 'algemeen' ? prev.allDay : false,
      endDate: kind === 'logeren' && prev.endDate <= prev.startDate ? addDays(prev.startDate, 1) : prev.endDate,
    }));

  const setStartDate = (v: string) =>
    setF((prev) => {
      // Einddatum schuift mee als die anders vóór de begindatum komt
      const delta = prev.kind === 'logeren' ? 1 : 0;
      const endDate = prev.endDate < v || prev.endDate === prev.startDate ? addDays(v, delta) : prev.endDate;
      return { ...prev, startDate: v, endDate };
    });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const draft: EventDraft = {
      id: props.event?.id,
      kind: f.kind,
      title: f.kind === 'algemeen' ? f.title.trim() || null : f.kind === 'vergadering' ? MEETING_TITLE : null,
      all_day: f.allDay,
      start_date: f.allDay ? f.startDate : null,
      end_date: f.allDay ? f.endDate : null,
      starts_at: f.allDay ? null : localToISO(f.startDate, f.startTime),
      ends_at: f.allDay ? null : localToISO(f.endDate, f.endTime),
      person_id: f.kind === 'vergadering' ? null : f.personId || null,
      guest_name: f.kind === 'logeren' ? f.guestName.trim() || null : null,
      note: f.note.trim() || null,
    };

    if (f.kind === 'algemeen' && !draft.title) return setError('Geef de afspraak een titel.');
    if (f.kind === 'logeren' && !draft.guest_name) return setError('Wie komt er logeren?');
    if (f.allDay && f.endDate < f.startDate) return setError('De einddatum ligt vóór de begindatum.');
    if (!f.allDay && new Date(draft.ends_at!) <= new Date(draft.starts_at!)) return setError('De eindtijd ligt vóór de begintijd.');

    if (f.kind === 'betty') {
      const conflicts = bettyConflicts({ id: draft.id, starts_at: draft.starts_at!, ends_at: draft.ends_at! }, s.events);
      if (conflicts.length) {
        const list = conflicts.map((c) => `• ${eventTitle(c, s.persons)} (${eventWhen(c)})`).join('\n');
        if (!window.confirm(`Betty is dan al gereserveerd:\n${list}\n\nToch opslaan?`)) return;
      }
    }

    setBusy(true);
    const ok = await s.saveEvent(draft);
    setBusy(false);
    if (ok) props.onClose();
  };

  const remove = async () => {
    if (!props.event) return;
    if (!window.confirm('Deze afspraak verwijderen?')) return;
    await s.deleteEvent(props.event.id);
    props.onClose();
  };

  const personSelect = (label: string, empty: string) => (
    <Field label={label}>
      <select value={f.personId} onChange={(e) => set('personId', e.target.value)} className="input">
        <option value="">{empty}</option>
        {s.residents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
    </Field>
  );

  return (
    <Sheet open={props.open} onClose={props.onClose} title={props.event ? 'Afspraak bewerken' : 'Nieuwe afspraak'}>
      <form onSubmit={submit} className="space-y-4">
        <Segmented
          value={f.kind}
          onChange={setKind}
          options={[{ value: 'betty', label: '🚗 Betty' }, { value: 'logeren', label: '🛏️ Logeren' }, { value: 'vergadering', label: '👥 Vergadering' }, { value: 'algemeen', label: '⭐ Algemeen' }]}
        />

        {f.kind === 'algemeen' && (
          <Field label="Titel">
            <input value={f.title} onChange={(e) => set('title', e.target.value)} className="input" placeholder="Bijv. verjaardag Senne" autoFocus={!props.event} />
          </Field>
        )}
        {f.kind === 'logeren' && (
          <Field label="Wie komt er logeren?">
            <input value={f.guestName} onChange={(e) => set('guestName', e.target.value)} className="input" placeholder="Naam" autoFocus={!props.event} />
          </Field>
        )}

        {f.kind === 'algemeen' && (
          <label className="flex items-center justify-between rounded-2xl bg-stone-50 px-4 py-3 dark:bg-stone-800/60">
            <span className="font-medium">Hele dag</span>
            <input type="checkbox" checked={f.allDay} onChange={(e) => set('allDay', e.target.checked)} className="size-5 accent-accent-600" />
          </label>
        )}

        {f.allDay ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-3">
            <Field label={f.kind === 'logeren' ? 'Aankomst' : 'Van'}>
              <input type="date" value={f.startDate} onChange={(e) => setStartDate(e.target.value)} className="input" required />
            </Field>
            <Field label={f.kind === 'logeren' ? 'Vertrek' : 'Tot en met'}>
              <input type="date" value={f.endDate} min={f.startDate} onChange={(e) => set('endDate', e.target.value)} className="input" required />
            </Field>
          </div>
        ) : (
          <div className="space-y-3">
            <div className={DATE_TIME}>
              <Field label="Begin">
                <input type="date" value={f.startDate} onChange={(e) => setStartDate(e.target.value)} className="input" required />
              </Field>
              <Field label="Tijd">
                <input type="time" value={f.startTime} onChange={(e) => set('startTime', e.target.value)} className="input" required />
              </Field>
            </div>
            <div className={DATE_TIME}>
              <Field label="Einde">
                <input type="date" value={f.endDate} min={f.startDate} onChange={(e) => set('endDate', e.target.value)} className="input" required />
              </Field>
              <Field label="Tijd">
                <input type="time" value={f.endTime} onChange={(e) => set('endTime', e.target.value)} className="input" required />
              </Field>
            </div>
          </div>
        )}

        {f.kind === 'betty' && personSelect('Wie rijdt?', 'Kies…')}
        {f.kind === 'logeren' && personSelect('Bij wie?', 'Niemand in het bijzonder')}

        <Field label={f.kind === 'betty' ? 'Bestemming / notitie' : f.kind === 'vergadering' ? 'Agendapunten' : 'Notitie'}>
          <textarea value={f.note} onChange={(e) => set('note', e.target.value)} rows={2} className="input resize-none" placeholder="Optioneel" />
        </Field>

        {f.kind === 'logeren' && (
          <p className="text-sm text-stone-500">Logés verschijnen als voorstel bij het mee-eten op de avonden dat ze er zijn.</p>
        )}

        {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">{error}</p>}

        <div className="flex gap-3 pt-1">
          {props.event && (
            <button type="button" onClick={() => void remove()} className="btn-secondary text-red-600 dark:text-red-400" aria-label="Verwijderen">
              <IconTrash />
            </button>
          )}
          <button type="submit" disabled={busy} className="btn-primary flex-1 py-3">{busy ? 'Opslaan…' : 'Opslaan'}</button>
        </div>
      </form>
    </Sheet>
  );
}
