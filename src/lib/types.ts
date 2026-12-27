export type MealStatus = 'ja' | 'nee' | 'misschien' | 'later';
export const MEAL_STATUSES: MealStatus[] = ['ja', 'nee', 'misschien', 'later'];

export interface Household {
  id: string;
  name: string;
}

export type Role = 'admin' | 'member';

export interface Person {
  id: string;
  household_id: string;
  name: string;
  color: string;
  is_resident: boolean;
  user_id: string | null;
  pattern: MealStatus[];
  sort: number;
  archived: boolean;
  created_at: string;
}

export interface MealEntry {
  household_id: string;
  date: string;
  person_id: string;
  status: MealStatus;
}

export interface WeekPhoto {
  household_id: string;
  week_start: string;
  path: string;
  uploaded_by: string | null;
  created_at: string;
}

export interface ListItem {
  id: string;
  household_id: string;
  text: string;
  done: boolean;
  done_at: string | null;
  /** account dat het toevoegde; null als dat account niet meer bestaat */
  created_by: string | null;
  created_at: string;
}

export interface Favorite {
  id: string;
  household_id: string;
  text: string;
  created_at: string;
}

export interface Chore extends ListItem {
  position: number;
}

export type EventKind = 'betty' | 'logeren' | 'vergadering' | 'algemeen';

export interface CalEvent {
  id: string;
  household_id: string;
  kind: EventKind;
  title: string | null;
  all_day: boolean;
  start_date: string | null;
  end_date: string | null;
  starts_at: string | null;
  ends_at: string | null;
  person_id: string | null;
  guest_name: string | null;
  note: string | null;
  /** account dat het toevoegde; null als dat account niet meer bestaat */
  created_by: string | null;
  created_at: string;
}

export interface CalendarToken {
  token: string;
  household_id: string;
  created_at: string;
}

export interface AllowedEmail {
  email: string;
  household_id: string;
  role: Role;
  person_id: string | null;
  created_at: string;
}
