import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from './store';
import { supabase } from './supabase';

/** Onderdelen met een melding bij iets nieuws van een huisgenoot */
export type Topic = 'bord' | 'boodschappen' | 'klusjes' | 'agenda';
/** Per onderdeel het tijdstip (ms) van het nieuwste dat de gebruiker heeft bekeken */
export type Seen = Record<Topic, number>;

const TOPICS: Topic[] = ['bord', 'boodschappen', 'klusjes', 'agenda'];
const KEYS: Record<Topic, string> = {
  bord: 'board_photo_seen_at',
  boodschappen: 'shopping_seen_at',
  klusjes: 'chores_seen_at',
  agenda: 'events_seen_at',
};
const NOTHING: Seen = { bord: 0, boodschappen: 0, klusjes: 0, agenda: 0 };

const newest = (a: Seen, b: Seen): Seen =>
  TOPICS.every((t) => a[t] >= b[t]) ? a : (Object.fromEntries(TOPICS.map((t) => [t, Math.max(a[t], b[t])])) as Seen);

export const isNewer = (createdAt: string, by: string | null, userId: string, since: number) =>
  by !== userId && Date.parse(createdAt) > since;

/** Wat de gebruiker heeft bekeken staat bij het account, zodat de meldingen op elk toestel kloppen. */
export function useSeenState(userId: string) {
  const [seen, setSeen] = useState<Seen>(NOTHING);
  /** wat er bij het account staat; null = nog niet geladen */
  const [saved, setSaved] = useState<Seen | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error) { console.error(error); return; }
      const meta = data.user.user_metadata ?? {};
      const stored = { ...NOTHING };
      const start = { ...NOTHING };
      for (const t of TOPICS) {
        stored[t] = Number(meta[KEYS[t]]) || 0;
        // eerste keer: wat er al in een lijst stond is niet ineens allemaal nieuw
        start[t] = stored[t] || (t === 'bord' ? 0 : Date.now());
      }
      setSaved(stored);
      setSeen((prev) => newest(prev, start));
    };
    void load();
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [userId]);

  const markSeen = useCallback((topic: Topic, at: number) => {
    setSeen((prev) => (at > prev[topic] ? { ...prev, [topic]: at } : prev));
  }, []);

  useEffect(() => {
    if (!saved) return;
    const changed = TOPICS.filter((t) => seen[t] > saved[t]);
    if (!changed.length) return;
    // even wachten: foto's op het bord laden kort na elkaar
    const timer = window.setTimeout(() => {
      void supabase.auth.updateUser({ data: Object.fromEntries(changed.map((t) => [KEYS[t], seen[t]])) }).then(({ error }) => {
        if (error) console.error(error);
        else setSaved((prev) => newest(prev ?? NOTHING, seen));
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [seen, saved]);

  return { seen: saved ? seen : null, markSeen };
}

/**
 * Voor een geopende lijst: markeert alles als bekeken, en zegt van elk item of het nieuw was. Dat blijft
 * zo zolang de lijst open is; na het wisselen van tab of het verlaten van de app is het niet meer nieuw.
 */
export function useNewItems(topic: Topic, items: { created_at: string; created_by: string | null }[]) {
  const { seen, markSeen, userId } = useStore();
  const [since, setSince] = useState<number | null>(seen ? seen[topic] : null);
  const current = useRef(seen);
  current.current = seen;

  useEffect(() => {
    if (since === null && seen) setSince(seen[topic]);
  }, [seen, since, topic]);

  // Komt de app terug van de achtergrond, dan laadt de store de lijst opnieuw en loopt dit nog een keer.
  useEffect(() => {
    if (since === null || !items.length || document.visibilityState !== 'visible') return;
    markSeen(topic, Math.max(...items.map((i) => Date.parse(i.created_at))));
  }, [items, since, topic, markSeen]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden' && current.current) setSince(current.current[topic]);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => document.removeEventListener('visibilitychange', onHide);
  }, [topic]);

  return (i: { created_at: string; created_by: string | null }) => since !== null && isNewer(i.created_at, i.created_by, userId, since);
}
