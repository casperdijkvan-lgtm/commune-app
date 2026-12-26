import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../lib/store';
import { supabase } from '../lib/supabase';
import { IconDots, IconShare } from './Icons';
import { Sheet } from './ui';

const SEEN = 'install_hint_seen';

/** In Safari of een andere browser op een iPhone, dus nog niet geopend vanaf het beginscherm. */
function inIphoneBrowser(): boolean {
  if (!/iPhone|iPod/.test(navigator.userAgent)) return false;
  const standalone = (navigator as { standalone?: boolean }).standalone === true;
  return !standalone && !window.matchMedia('(display-mode: standalone)').matches;
}

/**
 * Uitleg om de app op het beginscherm te zetten, één keer per gebruiker. Dat staat bij het account
 * en niet alleen op het toestel, omdat Safari opgeslagen gegevens na een tijdje wist.
 */
export function InstallHint() {
  const { userId } = useStore();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const key = `${SEEN}:${userId}`;
    if (!inIphoneBrowser() || localStorage.getItem(key)) return;
    let cancelled = false;
    void supabase.auth.getUser().then(({ data }) => {
      // Zonder antwoord weten we niet of het al is getoond; dan een volgende keer
      if (cancelled || !data.user) return;
      localStorage.setItem(key, '1');
      if (data.user.user_metadata?.[SEEN]) return;
      setOpen(true);
      void supabase.auth.updateUser({ data: { [SEEN]: true } });
    });
    return () => { cancelled = true; };
  }, [userId]);

  return (
    <Sheet open={open} onClose={() => setOpen(false)} title="Zet Commune op je beginscherm">
      <div className="flex items-center gap-3">
        <img src={`${import.meta.env.BASE_URL}apple-touch-icon.png`} width={52} height={52} alt="" className="rounded-xl shadow-sm" />
        <p className="text-sm text-stone-600 dark:text-stone-300">Dan open je Commune als een gewone app, zonder adresbalk.</p>
      </div>
      <ol className="mt-5 space-y-4">
        <Step n={1}>
          Tik in Safari op <Key><IconDots width={16} height={16} /></Key> en dan op <b>Deel</b> <Key><IconShare width={16} height={16} /></Key>. Zie je het deelsymbool al in beeld, tik daar dan meteen op.
        </Step>
        <Step n={2}>Scrol omlaag en tik op <b>Zet op beginscherm</b>.</Step>
        <Step n={3}>Laat <b>Open als webapp</b> aan staan als je dat ziet, en tik op <b>Voeg toe</b>.</Step>
        <Step n={4}>Open Commune voortaan vanaf je beginscherm. De eerste keer log je daar nog een keer in.</Step>
      </ol>
      <button type="button" onClick={() => setOpen(false)} className="btn-primary mt-6 w-full py-3">Begrepen</button>
      <p className="mt-2 text-center text-xs text-stone-500">Je ziet deze uitleg maar één keer.</p>
    </Sheet>
  );
}

function Step(props: { n: number; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-100 text-sm font-semibold text-accent-700 dark:bg-accent-900/60 dark:text-accent-200">{props.n}</span>
      <span className="min-w-0 flex-1 pt-0.5 text-[0.9375rem] leading-relaxed">{props.children}</span>
    </li>
  );
}

function Key(props: { children: ReactNode }) {
  return <span className="mx-0.5 inline-grid size-7 place-items-center rounded-lg bg-stone-100 align-middle text-accent-700 dark:bg-stone-800 dark:text-accent-300">{props.children}</span>;
}
