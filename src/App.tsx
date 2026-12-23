import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { IconCalendar, IconCamera, IconCart, IconChores, IconMeals, IconSettings } from './components/Icons';
import { InstallHint } from './components/InstallHint';
import { Spinner, Toast } from './components/ui';
import { watchKeyboard } from './lib/keyboard';
import { HouseholdProvider, useStore } from './lib/store';
import { isConfigured, supabase } from './lib/supabase';
import type { CalEvent, Household, Person, Role } from './lib/types';
import { Agenda } from './screens/Agenda';
import { Auth, NewPassword } from './screens/Auth';
import { Board, needsNextWeekPhoto } from './screens/Board';
import { Chores } from './screens/Chores';
import { EventSheet } from './screens/EventSheet';
import { Meals } from './screens/Meals';
import { Onboarding, PickMe } from './screens/Onboarding';
import { Settings } from './screens/Settings';
import { Shopping } from './screens/Shopping';

type Membership = { household: Household; role: Role } | null;

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [membership, setMembership] = useState<Membership | undefined>(undefined);
  const [pickMe, setPickMe] = useState<Person[] | null>(null);
  const [recovery, setRecovery] = useState(false);

  useEffect(() => {
    if (!isConfigured) return;
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true);
      setSession(s);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;

  const loadMembership = useCallback(async (): Promise<Membership> => {
    if (!userId) return null;
    const { data, error } = await supabase
      .from('members')
      .select('role, created_at, households(id, name)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(1);
    if (error) { console.error(error); return null; }
    const row = data?.[0] as unknown as { role: Role; households: Household } | undefined;
    const m = row ? { household: row.households, role: row.role } : null;
    setMembership(m);
    return m;
  }, [userId]);

  useEffect(() => {
    if (!userId) { setMembership(undefined); return; }
    void loadMembership();
  }, [userId, loadMembership]);

  const afterOnboarding = async () => {
    const m = await loadMembership();
    if (m && userId) {
      const { data } = await supabase.from('persons').select('*').eq('household_id', m.household.id).eq('is_resident', true).eq('archived', false).order('sort');
      const persons = (data ?? []) as Person[];
      if (!persons.some((p) => p.user_id === userId) && persons.some((p) => !p.user_id)) setPickMe(persons);
    }
  };

  if (!isConfigured) return <NotConfigured />;
  if (session === undefined || (session && membership === undefined)) return <Loading />;
  if (!session) return <Auth />;
  if (recovery) return <NewPassword onDone={() => setRecovery(false)} />;
  if (!membership) return <Onboarding onDone={() => void afterOnboarding()} />;
  if (pickMe) return <PickMe persons={pickMe} userId={session.user.id} onDone={() => setPickMe(null)} />;

  return (
    <HouseholdProvider household={membership.household} role={membership.role} userId={session.user.id}>
      <Shell />
    </HouseholdProvider>
  );
}

type Tab = 'eten' | 'agenda' | 'boodschappen' | 'klusjes' | 'bord';
const TABS: { id: Tab; label: string; icon: typeof IconMeals }[] = [
  { id: 'bord', label: 'Bord', icon: IconCamera },
  { id: 'eten', label: 'Eten', icon: IconMeals },
  { id: 'agenda', label: 'Agenda', icon: IconCalendar },
  { id: 'boodschappen', label: 'Boodschappen', icon: IconCart },
  { id: 'klusjes', label: 'Klusjes', icon: IconChores },
];

function tabFromHash(): Tab {
  const t = location.hash.replace(/^#\//, '') as Tab;
  return TABS.some((x) => x.id === t) ? t : 'eten';
}

function Shell() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [eventSheet, setEventSheet] = useState<{ open: boolean; event: CalEvent | null }>({ open: false, event: null });

  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(watchKeyboard, []);

  const go = (t: Tab) => {
    if (t === tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    history.replaceState(null, '', `#/${t}`);
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const openEvent = (e: CalEvent | null) => setEventSheet({ open: true, event: e });
  const openCount = s.shopping.filter((i) => !i.done).length;
  const photoDue = needsNextWeekPhoto(s.photos);
  const title = TABS.find((t) => t.id === tab)!.label;

  return (
    <div className="mx-auto min-h-dvh max-w-2xl">
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-stone-50/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl dark:border-stone-800/70 dark:bg-stone-950/85">
        <div className="flex h-15 items-center justify-between px-4">
          <div>
            <div className="text-[11px] font-medium tracking-wide text-stone-500 uppercase">{s.household.name}</div>
            <h1 className="-mt-0.5 text-xl font-semibold tracking-tight">{title}</h1>
          </div>
          <button onClick={() => setSettingsOpen(true)} className="btn-icon" aria-label="Instellingen">
            <IconSettings width={24} height={24} />
          </button>
        </div>
      </header>

      <main
        className={
          tab === 'eten' || tab === 'bord'
            ? 'flex overflow-x-clip min-h-[calc(100dvh-3.75rem-1px-env(safe-area-inset-top))] flex-col px-3 pt-1.5 pb-[calc(4.75rem+env(safe-area-inset-bottom))]'
            : 'px-4 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))]'
        }
      >
        {tab === 'eten' && <Meals />}
        {tab === 'boodschappen' && <Shopping />}
        {tab === 'klusjes' && <Chores />}
        {tab === 'agenda' && <Agenda onOpenEvent={openEvent} onNew={() => openEvent(null)} />}
        {tab === 'bord' && <Board />}
      </main>

      <nav className="kb-hide fixed inset-x-0 bottom-0 z-40 border-t border-stone-200/70 bg-white/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-stone-800/70 dark:bg-stone-900/90">
        <div className="mx-auto grid max-w-2xl grid-cols-5">
          {TABS.map((t) => {
            const active = t.id === tab;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => go(t.id)}
                className={`relative flex flex-col items-center gap-0.5 pt-2.5 pb-2 text-[10.5px] font-medium tracking-tight transition ${
                  active ? 'text-accent-700 dark:text-accent-400' : 'text-stone-500'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <span className={`grid h-8 w-14 place-items-center rounded-full transition ${active ? 'bg-accent-100 dark:bg-accent-900/50' : ''}`}>
                  <Icon width={22} height={22} strokeWidth={active ? 2.2 : 1.8} />
                </span>
                {t.label}
                {t.id === 'bord' && photoDue && (
                  <span className="absolute top-2 left-1/2 ml-3 size-2.5 rounded-full bg-red-500" aria-label="Foto voor volgende week ontbreekt" />
                )}
                {t.id === 'boodschappen' && openCount > 0 && (
                  <span className="absolute top-1.5 left-1/2 ml-3 min-w-5 rounded-full bg-accent-600 px-1.5 text-[10px] leading-5 font-semibold text-white">
                    {openCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      <Settings open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <EventSheet open={eventSheet.open} event={eventSheet.event} onClose={() => setEventSheet({ open: false, event: null })} />
      <InstallHint />
      <Toast message={s.toast} />
    </div>
  );
}

function Loading() {
  return <div className="grid min-h-dvh place-items-center"><Spinner /></div>;
}

function NotConfigured() {
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-semibold">Supabase is nog niet ingesteld</h1>
      <p className="mt-3 text-stone-600 dark:text-stone-400">
        Zet <code>VITE_SUPABASE_URL</code> en <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env.local</code> (lokaal) of als
        repository-variabelen op GitHub. Zie <code>SETUP.md</code>.
      </p>
    </div>
  );
}
