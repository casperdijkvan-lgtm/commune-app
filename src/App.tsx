import { useCallback, useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { IconCalendar, IconCamera, IconCart, IconChores, IconMeals, IconPlus, IconSettings } from './components/Icons';
import { InstallHint } from './components/InstallHint';
import { Spinner, Toast } from './components/ui';
import { watchKeyboard } from './lib/keyboard';
import { HouseholdProvider, useStore } from './lib/store';
import { useTabFit } from './lib/tabfit';
import { isConfigured, supabase } from './lib/supabase';
import type { CalEvent, Household, Person, Role } from './lib/types';
import { Agenda } from './screens/Agenda';
import { Auth, NewPassword } from './screens/Auth';
import { Board } from './screens/Board';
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

  const nav = useRef<HTMLElement>(null);
  useTabFit(nav);

  const go = (t: Tab) => {
    if (t === tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    history.replaceState(null, '', `#/${t}`);
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const openEvent = (e: CalEvent | null) => setEventSheet({ open: true, event: e });
  const openCount = s.shopping.filter((i) => !i.done).length;
  const title = TABS.find((t) => t.id === tab)!.label;
  // Elke tab begint op dezelfde linkerlijn. Lijsten en het rooster blijven leesbaar smal; foto's en de
  // twee kolommen van boodschappen benutten de breedte.
  const width = tab === 'bord' || tab === 'boodschappen' ? '' : 'max-w-2xl';

  return (
    <div className="min-h-dvh pl-[var(--sidebar)]">
      <header className="scroll-edge-top sticky top-0 z-30 pt-[env(safe-area-inset-top)] pr-[var(--inset-r)] pl-[var(--inset-l)]">
        <div className="mx-auto max-w-2xl lg:max-w-5xl">
          <div className={`flex h-[var(--header)] items-center justify-between gap-3 ${width}`}>
            <div className="min-w-0">
              <div className="truncate text-[0.6875rem] font-medium tracking-wide text-stone-500 uppercase md:hidden short:hidden">{s.household.name}</div>
              <h1 className="-mt-0.5 truncate text-xl font-semibold tracking-tight md:text-2xl short:text-lg">{title}</h1>
            </div>
            {tab === 'agenda' && (
              <button type="button" onClick={() => openEvent(null)} className="btn-primary shrink-0 gap-1.5 max-md:hidden">
                <IconPlus width={18} height={18} /> Nieuwe afspraak
              </button>
            )}
            <button onClick={() => setSettingsOpen(true)} className="btn-icon -mr-2 shrink-0 md:hidden" aria-label="Instellingen">
              <IconSettings width={24} height={24} />
            </button>
          </div>
        </div>
      </header>

      <main className="flex min-h-[calc(100dvh-var(--header)-env(safe-area-inset-top))] flex-col overflow-x-clip pt-2 pr-[var(--inset-r)] pb-[calc(var(--chrome-bottom)+1rem)] pl-[var(--inset-l)]">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col lg:max-w-5xl">
          <div className={`flex w-full flex-1 flex-col ${width}`}>
            {tab === 'eten' && <Meals />}
            {tab === 'boodschappen' && <Shopping />}
            {tab === 'klusjes' && <Chores />}
            {tab === 'agenda' && <Agenda onOpenEvent={openEvent} onNew={() => openEvent(null)} />}
            {tab === 'bord' && <Board />}
          </div>
        </div>
      </main>

      <div className="scroll-edge-bottom kb-hide z-20 md:hidden" />
      <nav ref={nav} className="tabbar kb-hide">
        <div className="truncate px-3 pt-1 pb-2 text-lg font-semibold tracking-tight max-md:hidden short:py-1 short:text-base">{s.household.name}</div>
        {TABS.map((t) => {
          const active = t.id === tab;
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" onClick={() => go(t.id)} className="tab" aria-current={active ? 'page' : undefined}>
              <span className="relative shrink-0">
                <Icon strokeWidth={active ? 2.2 : 1.8} />
                {t.id !== 'eten' && s.hasNew[t.id] && (
                  // bij boodschappen kleurt op een telefoon het aantal rood
                  <span className={`absolute -top-0.5 -right-1 size-2.5 rounded-full bg-red-500 ${t.id === 'boodschappen' ? 'max-md:hidden' : ''}`} />
                )}
                {t.id === 'boodschappen' && openCount > 0 && (
                  <span className={`absolute -top-1 left-3.5 short:-left-2.5 min-w-[18px] rounded-full md:hidden px-1 text-center text-[10px] leading-[18px] font-semibold text-white ${s.hasNew.boodschappen ? 'bg-red-500' : 'bg-accent-600'}`}>
                    {openCount}
                  </span>
                )}
              </span>
              <span data-tab-label>{t.label}{t.id !== 'eten' && s.hasNew[t.id] && <span className="sr-only"> (nieuw)</span>}</span>
              {t.id === 'boodschappen' && openCount > 0 && <span className="ml-auto text-sm tabular-nums max-md:hidden">{openCount}</span>}
            </button>
          );
        })}
        <button type="button" onClick={() => setSettingsOpen(true)} className="tab max-md:hidden md:mt-2 short:mt-0">
          <IconSettings strokeWidth={1.8} className="shrink-0" /> Instellingen
        </button>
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
