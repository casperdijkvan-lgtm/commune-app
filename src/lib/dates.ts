// Alle datums als lokale 'YYYY-MM-DD'-strings; weken beginnen op maandag.

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, n: number): string {
  const d = parseISODate(s);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function today(): string {
  return toISODate(new Date());
}

/** 0 = maandag … 6 = zondag */
export function weekdayIndex(s: string): number {
  return (parseISODate(s).getDay() + 6) % 7;
}

export function startOfWeek(s: string): string {
  return addDays(s, -weekdayIndex(s));
}

export function weekDays(weekStart: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function isoWeekNumber(s: string): number {
  const d = parseISODate(s);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const firstThursday = new Date(target.getFullYear(), 0, 4);
  return 1 + Math.round(((target.getTime() - firstThursday.getTime()) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7);
}

const fmtDay = new Intl.DateTimeFormat('nl-NL', { weekday: 'long' });
const fmtDayShort = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' });
const fmtDayMonth = new Intl.DateTimeFormat('nl-NL', { day: 'numeric', month: 'short' });
const fmtLong = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtTime = new Intl.DateTimeFormat('nl-NL', { hour: '2-digit', minute: '2-digit' });

export const weekdayName = (s: string) => fmtDay.format(parseISODate(s));
export const dayShort = (s: string) => fmtDayShort.format(parseISODate(s));
export const dayMonth = (s: string) => fmtDayMonth.format(parseISODate(s));
export const dayLong = (s: string) => fmtLong.format(parseISODate(s));
export const timeOf = (iso: string) => fmtTime.format(new Date(iso));

/** Moment in het verleden, bijv. 'vandaag om 14:05' of 'di 9 dec om 08:30' (met jaartal als het niet dit jaar was) */
export function momentLabel(iso: string): string {
  const day = isoToLocalDate(iso);
  const now = today();
  const label = day === now ? 'vandaag'
    : day === addDays(now, -1) ? 'gisteren'
    : day.slice(0, 4) === now.slice(0, 4) ? dayShort(day)
    : `${dayShort(day)} ${day.slice(0, 4)}`;
  return `${label} om ${timeOf(iso)}`;
}

export const WEEKDAY_LETTERS = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

export function weekLabel(weekStart: string): string {
  const end = addDays(weekStart, 6);
  return `${dayMonth(weekStart)} – ${dayMonth(end)}`;
}

/** Lokale datum + tijd ('HH:MM') → ISO-timestamp */
export function localToISO(date: string, time: string): string {
  const [h, m] = time.split(':').map(Number);
  const d = parseISODate(date);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function isoToLocalDate(iso: string): string {
  return toISODate(new Date(iso));
}

export function isoToLocalTime(iso: string): string {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
