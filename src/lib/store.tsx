import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { errorMessage, supabase } from './supabase';
import { GUEST_COLOR, PERSON_COLORS } from './colors';
import { resizeImage, type Crop } from './image';
import type { CalEvent, Chore, Favorite, Household, ListItem, MealEntry, MealStatus, Person, Role, WeekPhoto } from './types';

type Table = 'persons' | 'meal_entries' | 'week_photos' | 'shopping_items' | 'chores' | 'events';
const TABLES: Table[] = ['persons', 'meal_entries', 'week_photos', 'shopping_items', 'chores', 'events'];

/** In de gegevens van het account: tijdstip (ms) van de nieuwste planbordfoto die de gebruiker heeft bekeken */
const PHOTO_SEEN = 'board_photo_seen_at';

export const entryKey = (date: string, personId: string) => `${date}|${personId}`;

export type EventDraft = Omit<CalEvent, 'id' | 'household_id' | 'created_at'> & { id?: string };

interface Store {
  household: Household;
  role: Role;
  userId: string;
  persons: Person[];
  residents: Person[];
  guests: Person[];
  me: Person | undefined;
  entries: Map<string, MealEntry>;
  shopping: ListItem[];
  /** null = (nog) niet beschikbaar */
  favorites: Favorite[] | null;
  chores: Chore[];
  events: CalEvent[];
  photos: Map<string, WeekPhoto>;
  /** Een huisgenoot heeft een foto geplaatst die deze gebruiker nog niet heeft bekeken */
  hasNewPhoto: boolean;
  toast: string | null;
  showToast(msg: string): void;
  ensureRange(from: string, to: string): void;
  statusFor(person: Person, date: string, weekday: number): MealStatus;
  setMeal(date: string, personId: string, status: MealStatus): Promise<void>;
  removeMeal(date: string, personId: string): Promise<void>;
  addGuest(date: string, name: string): Promise<void>;
  addShopping(text: string): Promise<void>;
  toggleShopping(item: ListItem): Promise<void>;
  editShopping(id: string, text: string): Promise<void>;
  deleteShopping(id: string): Promise<void>;
  clearShoppingDone(): Promise<void>;
  addFavorite(text: string): Promise<void>;
  deleteFavorite(id: string): Promise<void>;
  addChore(text: string): Promise<void>;
  toggleChore(item: Chore): Promise<void>;
  editChore(id: string, text: string): Promise<void>;
  deleteChore(id: string): Promise<void>;
  clearChoresDone(): Promise<void>;
  reorderChores(ids: string[]): Promise<void>;
  saveEvent(ev: EventDraft): Promise<boolean>;
  deleteEvent(id: string): Promise<void>;
  /** false = mislukt (de melding is dan al getoond) */
  uploadPhoto(weekStart: string, file: Blob, crop: Crop): Promise<boolean>;
  markPhotoSeen(photo: WeekPhoto): void;
  photoFile(path: string): Promise<Blob | null>;
  deletePhoto(weekStart: string): Promise<void>;
  photoUrl(path: string): Promise<string | null>;
  updatePerson(id: string, patch: Partial<Person>): Promise<void>;
  addResident(name: string): Promise<void>;
  renameHousehold(name: string): Promise<void>;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore buiten HouseholdProvider');
  return s;
}

const byText = (a: Favorite, b: Favorite) => a.text.localeCompare(b.text, 'nl');
const byPosition = (a: Chore, b: Chore) => a.position - b.position || a.created_at.localeCompare(b.created_at);

export function HouseholdProvider(props: { household: Household; role: Role; userId: string; children: ReactNode }) {
  const { role, userId } = props;
  const [household, setHousehold] = useState(props.household);
  const hid = household.id;

  const [persons, setPersons] = useState<Person[]>([]);
  const [entries, setEntries] = useState<Map<string, MealEntry>>(new Map());
  const [shopping, setShopping] = useState<ListItem[]>([]);
  const [favorites, setFavorites] = useState<Favorite[] | null>(null);
  const [chores, setChores] = useState<Chore[]>([]);
  const [events, setEvents] = useState<CalEvent[]>([]);
  const [photos, setPhotos] = useState<Map<string, WeekPhoto>>(new Map());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const rangeRef = useRef<{ from: string; to: string } | null>(null);
  const urlCache = useRef(new Map<string, { url: string; at: number }>());

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const report = useCallback((e: unknown) => {
    console.error(e);
    showToast(errorMessage(e));
  }, [showToast]);

  // ─── Laden ────────────────────────────────────────────────────────────────
  const loaders = useMemo(() => ({
    async persons() {
      const { data, error } = await supabase.from('persons').select('*').eq('household_id', hid);
      if (error) return report(error);
      setPersons(data as Person[]);
    },
    async meal_entries() {
      const r = rangeRef.current;
      if (!r) return;
      const { data, error } = await supabase
        .from('meal_entries').select('*').eq('household_id', hid).gte('date', r.from).lte('date', r.to);
      if (error) return report(error);
      setEntries(new Map((data as MealEntry[]).map((e) => [entryKey(e.date, e.person_id), e])));
    },
    async week_photos() {
      const { data, error } = await supabase.from('week_photos').select('*').eq('household_id', hid);
      if (error) return report(error);
      setPhotos(new Map((data as WeekPhoto[]).map((p) => [p.week_start, p])));
    },
    async shopping_items() {
      const { data, error } = await supabase.from('shopping_items').select('*').eq('household_id', hid);
      if (error) return report(error);
      setShopping(data as ListItem[]);
    },
    async chores() {
      const { data, error } = await supabase.from('chores').select('*').eq('household_id', hid);
      if (error) return report(error);
      setChores((data as Chore[]).sort(byPosition));
    },
    async events() {
      const { data, error } = await supabase.from('events').select('*').eq('household_id', hid);
      if (error) return report(error);
      setEvents(data as CalEvent[]);
    },
  }), [hid, report]);

  const reloadAll = useCallback(() => {
    for (const t of TABLES) void loaders[t]();
  }, [loaders]);

  useEffect(() => {
    reloadAll();
    const timers = new Map<Table, number>();
    const schedule = (t: Table) => {
      window.clearTimeout(timers.get(t));
      timers.set(t, window.setTimeout(() => void loaders[t](), 250));
    };
    const channel = supabase.channel(`household-${hid}`);
    for (const t of TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, () => schedule(t));
    }
    channel.subscribe();
    // iOS kan de verbinding verbreken als de app op de achtergrond staat
    const onVisible = () => { if (document.visibilityState === 'visible') reloadAll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      timers.forEach((t) => window.clearTimeout(t));
      void supabase.removeChannel(channel);
    };
  }, [hid, loaders, reloadAll]);

  // Vaste boodschappen los van de rest: ontbreekt de tabel nog, dan blijft de rest van de app (en realtime) werken.
  const loadFavorites = useCallback(async () => {
    const { data, error } = await supabase.from('shopping_favorites').select('*').eq('household_id', hid);
    if (error) { console.error(error); return; }
    setFavorites((data as Favorite[]).sort(byText));
  }, [hid]);

  useEffect(() => {
    void loadFavorites();
    const channel = supabase
      .channel(`favorites-${hid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_favorites' }, () => void loadFavorites())
      .subscribe();
    const onVisible = () => { if (document.visibilityState === 'visible') void loadFavorites(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [hid, loadFavorites]);

  // Bekeken foto's staan bij het account, zodat het bolletje op elk toestel van de gebruiker klopt.
  const [photoSeen, setPhotoSeen] = useState(0);
  /** wat er bij het account staat; null = nog niet geladen */
  const [photoSeenSaved, setPhotoSeenSaved] = useState<number | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) { console.error(error); return; }
      const at = Number(data.user.user_metadata?.[PHOTO_SEEN]) || 0;
      setPhotoSeenSaved(at);
      setPhotoSeen((prev) => Math.max(prev, at));
    };
    void load();
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [userId]);

  const markPhotoSeen = useCallback((photo: WeekPhoto) => {
    setPhotoSeen((prev) => Math.max(prev, Date.parse(photo.created_at)));
  }, []);

  useEffect(() => {
    if (photoSeenSaved === null || photoSeen <= photoSeenSaved) return;
    // even wachten: de foto's op het bord laden kort na elkaar
    const timer = window.setTimeout(() => {
      void supabase.auth.updateUser({ data: { [PHOTO_SEEN]: photoSeen } }).then(({ error }) => {
        if (error) console.error(error);
        else setPhotoSeenSaved(photoSeen);
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [photoSeen, photoSeenSaved]);

  const hasNewPhoto = useMemo(
    () => photoSeenSaved !== null
      && [...photos.values()].some((p) => p.uploaded_by !== userId && Date.parse(p.created_at) > photoSeen),
    [photos, photoSeen, photoSeenSaved, userId],
  );

  const ensureRange = useCallback((from: string, to: string) => {
    const r = rangeRef.current;
    if (r && r.from <= from && r.to >= to) return;
    rangeRef.current = {
      from: r && r.from < from ? r.from : from,
      to: r && r.to > to ? r.to : to,
    };
    void loaders.meal_entries();
  }, [loaders]);

  // ─── Afgeleid ─────────────────────────────────────────────────────────────
  const residents = useMemo(
    () => persons.filter((p) => p.is_resident && !p.archived).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name)),
    [persons],
  );
  const guests = useMemo(
    () => persons.filter((p) => !p.is_resident && !p.archived).sort((a, b) => a.name.localeCompare(b.name)),
    [persons],
  );
  const me = useMemo(() => persons.find((p) => p.user_id === userId), [persons, userId]);

  const statusFor = useCallback((person: Person, date: string, weekday: number): MealStatus => {
    const e = entries.get(entryKey(date, person.id));
    if (e) return e.status;
    return person.pattern?.[weekday] ?? 'ja';
  }, [entries]);

  // ─── Mee-eten ─────────────────────────────────────────────────────────────
  const setMeal = useCallback(async (date: string, personId: string, status: MealStatus) => {
    const row: MealEntry = { household_id: hid, date, person_id: personId, status };
    setEntries((prev) => new Map(prev).set(entryKey(date, personId), row));
    const { error } = await supabase
      .from('meal_entries')
      .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'date,person_id' });
    if (error) { report(error); void loaders.meal_entries(); }
  }, [hid, loaders, report]);

  const removeMeal = useCallback(async (date: string, personId: string) => {
    setEntries((prev) => { const m = new Map(prev); m.delete(entryKey(date, personId)); return m; });
    const { error } = await supabase.from('meal_entries').delete().eq('date', date).eq('person_id', personId);
    if (error) { report(error); void loaders.meal_entries(); }
  }, [loaders, report]);

  const addGuest = useCallback(async (date: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    let person = persons.find((p) => !p.is_resident && p.name.toLowerCase() === clean.toLowerCase());
    if (person?.archived) {
      await supabase.from('persons').update({ archived: false }).eq('id', person.id);
      setPersons((prev) => prev.map((p) => (p.id === person!.id ? { ...p, archived: false } : p)));
    }
    if (!person) {
      const { data, error } = await supabase
        .from('persons')
        .insert({ household_id: hid, name: clean, is_resident: false, color: GUEST_COLOR })
        .select()
        .single();
      if (error || !data) return report(error);
      person = data as Person;
      setPersons((prev) => [...prev, person!]);
    }
    await setMeal(date, person.id, 'ja');
  }, [hid, persons, report, setMeal]);

  // ─── Boodschappen ─────────────────────────────────────────────────────────
  const addShopping = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const { data, error } = await supabase.from('shopping_items').insert({ household_id: hid, text: clean }).select().single();
    if (error) return report(error);
    setShopping((prev) => (prev.some((i) => i.id === data.id) ? prev : [...prev, data as ListItem]));
  }, [hid, report]);

  const toggleShopping = useCallback(async (item: ListItem) => {
    const done = !item.done;
    const done_at = done ? new Date().toISOString() : null;
    setShopping((prev) => prev.map((i) => (i.id === item.id ? { ...i, done, done_at } : i)));
    const { error } = await supabase.from('shopping_items').update({ done, done_at }).eq('id', item.id);
    if (error) { report(error); void loaders.shopping_items(); }
  }, [loaders, report]);

  const editShopping = useCallback(async (id: string, text: string) => {
    setShopping((prev) => prev.map((i) => (i.id === id ? { ...i, text } : i)));
    const { error } = await supabase.from('shopping_items').update({ text }).eq('id', id);
    if (error) { report(error); void loaders.shopping_items(); }
  }, [loaders, report]);

  const deleteShopping = useCallback(async (id: string) => {
    setShopping((prev) => prev.filter((i) => i.id !== id));
    const { error } = await supabase.from('shopping_items').delete().eq('id', id);
    if (error) { report(error); void loaders.shopping_items(); }
  }, [loaders, report]);

  const clearShoppingDone = useCallback(async () => {
    setShopping((prev) => prev.filter((i) => !i.done));
    const { error } = await supabase.from('shopping_items').delete().eq('household_id', hid).eq('done', true);
    if (error) { report(error); void loaders.shopping_items(); }
  }, [hid, loaders, report]);

  const addFavorite = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (favorites?.some((f) => f.text.toLowerCase() === clean.toLowerCase())) return showToast(`${clean} staat er al bij`);
    const { data, error } = await supabase.from('shopping_favorites').insert({ household_id: hid, text: clean }).select().single();
    if (error) return report(error);
    setFavorites((prev) => (prev?.some((f) => f.id === data.id) ? prev : [...(prev ?? []), data as Favorite].sort(byText)));
  }, [favorites, hid, report, showToast]);

  const deleteFavorite = useCallback(async (id: string) => {
    setFavorites((prev) => prev && prev.filter((f) => f.id !== id));
    const { error } = await supabase.from('shopping_favorites').delete().eq('id', id);
    if (error) { report(error); void loadFavorites(); }
  }, [loadFavorites, report]);

  // ─── Klusjes ──────────────────────────────────────────────────────────────
  const addChore = useCallback(async (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const position = chores.reduce((m, c) => Math.max(m, c.position), 0) + 1;
    const { data, error } = await supabase.from('chores').insert({ household_id: hid, text: clean, position }).select().single();
    if (error) return report(error);
    setChores((prev) => (prev.some((c) => c.id === data.id) ? prev : [...prev, data as Chore].sort(byPosition)));
  }, [chores, hid, report]);

  const toggleChore = useCallback(async (item: Chore) => {
    const done = !item.done;
    const done_at = done ? new Date().toISOString() : null;
    // Teruggezet klusje komt onderaan de open lijst
    const position = done ? item.position : chores.reduce((m, c) => Math.max(m, c.position), 0) + 1;
    setChores((prev) => prev.map((c) => (c.id === item.id ? { ...c, done, done_at, position } : c)).sort(byPosition));
    const { error } = await supabase.from('chores').update({ done, done_at, position }).eq('id', item.id);
    if (error) { report(error); void loaders.chores(); }
  }, [chores, loaders, report]);

  const editChore = useCallback(async (id: string, text: string) => {
    setChores((prev) => prev.map((i) => (i.id === id ? { ...i, text } : i)));
    const { error } = await supabase.from('chores').update({ text }).eq('id', id);
    if (error) { report(error); void loaders.chores(); }
  }, [loaders, report]);

  const deleteChore = useCallback(async (id: string) => {
    setChores((prev) => prev.filter((c) => c.id !== id));
    const { error } = await supabase.from('chores').delete().eq('id', id);
    if (error) { report(error); void loaders.chores(); }
  }, [loaders, report]);

  const clearChoresDone = useCallback(async () => {
    setChores((prev) => prev.filter((c) => !c.done));
    const { error } = await supabase.from('chores').delete().eq('household_id', hid).eq('done', true);
    if (error) { report(error); void loaders.chores(); }
  }, [hid, loaders, report]);

  const reorderChores = useCallback(async (ids: string[]) => {
    const pos = new Map(ids.map((id, i) => [id, i + 1]));
    const changed: Chore[] = [];
    const next = chores.map((c) => {
      const p = pos.get(c.id);
      if (p !== undefined && p !== c.position) {
        const u = { ...c, position: p };
        changed.push(u);
        return u;
      }
      return c;
    }).sort(byPosition);
    setChores(next);
    if (!changed.length) return;
    const results = await Promise.all(
      changed.map((c) => supabase.from('chores').update({ position: c.position }).eq('id', c.id)),
    );
    const err = results.find((r) => r.error)?.error;
    if (err) { report(err); void loaders.chores(); }
  }, [chores, loaders, report]);

  // ─── Agenda ───────────────────────────────────────────────────────────────
  const saveEvent = useCallback(async (ev: EventDraft): Promise<boolean> => {
    const { id, ...fields } = ev;
    const res = id
      ? await supabase.from('events').update(fields).eq('id', id)
      : await supabase.from('events').insert({ ...fields, household_id: hid });
    if (res.error) { report(res.error); return false; }
    await loaders.events();
    return true;
  }, [hid, loaders, report]);

  const deleteEvent = useCallback(async (id: string) => {
    setEvents((prev) => prev.filter((e) => e.id !== id));
    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) { report(error); void loaders.events(); }
  }, [loaders, report]);

  // ─── Planbordfoto's ───────────────────────────────────────────────────────
  const photoUrl = useCallback(async (path: string) => {
    const cached = urlCache.current.get(path);
    if (cached && Date.now() - cached.at < 50 * 60 * 1000) return cached.url;
    const { data, error } = await supabase.storage.from('planbord').createSignedUrl(path, 60 * 60);
    if (error || !data) { report(error); return null; }
    urlCache.current.set(path, { url: data.signedUrl, at: Date.now() });
    return data.signedUrl;
  }, [report]);

  const photoFile = useCallback(async (path: string) => {
    const { data, error } = await supabase.storage.from('planbord').download(path);
    if (error || !data) { report(error); return null; }
    return data;
  }, [report]);

  const uploadPhoto = useCallback(async (weekStart: string, file: Blob, crop: Crop): Promise<boolean> => {
    try {
      const blob = await resizeImage(file, crop);
      const path = `${hid}/${weekStart}-${Date.now()}.jpg`;
      const up = await supabase.storage.from('planbord').upload(path, blob, { contentType: 'image/jpeg' });
      if (up.error) throw up.error;
      const old = photos.get(weekStart);
      const { error } = await supabase.from('week_photos').upsert(
        { household_id: hid, week_start: weekStart, path, uploaded_by: userId, created_at: new Date().toISOString() },
        { onConflict: 'household_id,week_start' },
      );
      if (error) throw error;
      if (old) void supabase.storage.from('planbord').remove([old.path]);
      await loaders.week_photos();
      showToast('Foto van het planbord opgeslagen');
      return true;
    } catch (e) {
      report(e);
      return false;
    }
  }, [hid, loaders, photos, report, showToast, userId]);

  const deletePhoto = useCallback(async (weekStart: string) => {
    const old = photos.get(weekStart);
    if (!old) return;
    const { error } = await supabase.from('week_photos').delete().eq('household_id', hid).eq('week_start', weekStart);
    if (error) return report(error);
    void supabase.storage.from('planbord').remove([old.path]);
    await loaders.week_photos();
  }, [hid, loaders, photos, report]);

  // ─── Personen & huishouden ────────────────────────────────────────────────
  const updatePerson = useCallback(async (id: string, patch: Partial<Person>) => {
    setPersons((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    const { error } = await supabase.from('persons').update(patch).eq('id', id);
    if (error) { report(error); void loaders.persons(); }
  }, [loaders, report]);

  const addResident = useCallback(async (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const all = persons.filter((p) => p.is_resident);
    const color = PERSON_COLORS[all.length % PERSON_COLORS.length];
    const sort = all.reduce((m, p) => Math.max(m, p.sort), -1) + 1;
    const { error } = await supabase.from('persons').insert({ household_id: hid, name: clean, color, sort, is_resident: true });
    if (error) return report(error);
    await loaders.persons();
  }, [hid, loaders, persons, report]);

  const renameHousehold = useCallback(async (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const { error } = await supabase.from('households').update({ name: clean }).eq('id', hid);
    if (error) return report(error);
    setHousehold((h) => ({ ...h, name: clean }));
  }, [hid, report]);

  const value: Store = {
    household, role, userId, persons, residents, guests, me, entries, shopping, favorites, chores, events, photos, hasNewPhoto,
    toast, showToast, ensureRange, statusFor, setMeal, removeMeal, addGuest,
    addShopping, toggleShopping, editShopping, deleteShopping, clearShoppingDone, addFavorite, deleteFavorite,
    addChore, toggleChore, editChore, deleteChore, clearChoresDone, reorderChores,
    saveEvent, deleteEvent, uploadPhoto, deletePhoto, photoUrl, markPhotoSeen, photoFile, updatePerson, addResident, renameHousehold,
  };

  return <Ctx.Provider value={value}>{props.children}</Ctx.Provider>;
}
