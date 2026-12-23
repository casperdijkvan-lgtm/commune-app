import { dayMonth, isoToLocalDate, isoToLocalTime, today } from './dates';
import type { CalEvent, EventKind, Person } from './types';

export const KIND_LABEL: Record<EventKind, string> = { betty: 'Betty', logeren: 'Logeren', vergadering: 'Vergadering', algemeen: 'Algemeen' };
export const KIND_COLOR: Record<EventKind, string> = { betty: '#3b82f6', logeren: '#8e6cc0', vergadering: '#0d9488', algemeen: '#d97706' };

/** Vaste titel; wordt ook opgeslagen, zodat het agenda-abonnement hem toont */
export const MEETING_TITLE = 'Commune-vergadering';

export function eventStartDate(e: CalEvent): string {
  return e.all_day ? e.start_date! : isoToLocalDate(e.starts_at!);
}

export function eventEndDate(e: CalEvent): string {
  return e.all_day ? e.end_date! : isoToLocalDate(e.ends_at!);
}

export function isOnDay(e: CalEvent, date: string): boolean {
  return eventStartDate(e) <= date && eventEndDate(e) >= date;
}

export function isUpcoming(e: CalEvent): boolean {
  return eventEndDate(e) >= today();
}

export function sortEvents(a: CalEvent, b: CalEvent): number {
  const ka = a.all_day ? `${a.start_date}T00` : a.starts_at!;
  const kb = b.all_day ? `${b.start_date}T00` : b.starts_at!;
  return ka < kb ? -1 : ka > kb ? 1 : 0;
}

/** Logés die op deze dag 's avonds aanwezig zijn (aankomst t/m dag vóór vertrek) */
export function staysForDinner(e: CalEvent, date: string): boolean {
  if (e.kind !== 'logeren' || !e.all_day || !e.start_date || !e.end_date) return false;
  if (e.start_date === e.end_date) return date === e.start_date;
  return e.start_date <= date && date < e.end_date;
}

export function eventTitle(e: CalEvent, persons: Person[]): string {
  const who = e.person_id ? persons.find((p) => p.id === e.person_id)?.name : undefined;
  if (e.kind === 'betty') return who ? `Betty · ${who}` : 'Betty';
  if (e.kind === 'logeren') return `${e.guest_name || 'Logé'} logeert${who ? ` bij ${who}` : ''}`;
  if (e.kind === 'vergadering') return MEETING_TITLE;
  return e.title || 'Afspraak';
}

/** Tijd-/datumtekst, eventueel relatief aan een getoonde dag */
export function eventWhen(e: CalEvent, onDay?: string): string {
  if (e.all_day) {
    if (e.start_date === e.end_date) return onDay ? 'hele dag' : dayMonth(e.start_date!);
    if (e.kind === 'logeren') return `${dayMonth(e.start_date!)} → ${dayMonth(e.end_date!)}`;
    return `${dayMonth(e.start_date!)} – ${dayMonth(e.end_date!)}`;
  }
  const sd = isoToLocalDate(e.starts_at!);
  const ed = isoToLocalDate(e.ends_at!);
  const st = isoToLocalTime(e.starts_at!);
  const et = isoToLocalTime(e.ends_at!);
  if (sd === ed) return onDay ? `${st}–${et}` : `${dayMonth(sd)} · ${st}–${et}`;
  if (onDay === sd) return `vanaf ${st}`;
  if (onDay === ed) return `tot ${et}`;
  if (onDay) return 'hele dag';
  return `${dayMonth(sd)} ${st} – ${dayMonth(ed)} ${et}`;
}

/** Overlappende Betty-reserveringen */
export function bettyConflicts(draft: { id?: string; starts_at: string; ends_at: string }, events: CalEvent[]): CalEvent[] {
  const s = new Date(draft.starts_at).getTime();
  const en = new Date(draft.ends_at).getTime();
  return events.filter((e) => {
    if (e.kind !== 'betty' || e.id === draft.id) return false;
    const es = e.all_day ? new Date(`${e.start_date}T00:00`).getTime() : new Date(e.starts_at!).getTime();
    const ee = e.all_day ? new Date(`${e.end_date}T23:59`).getTime() : new Date(e.ends_at!).getTime();
    return s < ee && en > es;
  });
}
