import { useEffect, useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';
import { IconCheck, IconPlus, IconRepeat, IconRight, IconX } from './Icons';

/** Openen en sluiten zitten op precies dezelfde plek aan de rechterrand */
const EDGE_BUTTON = 'kb-hide fixed top-1/2 right-0 grid h-14 w-[calc(2rem+env(safe-area-inset-right))] -translate-y-1/2 place-items-center rounded-l-2xl bg-accent-600 pr-[env(safe-area-inset-right)] text-white shadow-lg transition hover:bg-accent-700';

/** Knopje aan de rechterrand dat een venster met vaste boodschappen uitschuift. */
export function FavoritesDrawer() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${EDGE_BUTTON} z-20 lg:hidden`}
        aria-label="Vaste boodschappen openen"
        title="Vaste boodschappen"
      >
        <IconRepeat width={18} height={18} />
      </button>

      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Vaste boodschappen">
          <div className="absolute inset-0 animate-fade bg-black/40 backdrop-blur-[2px]" onClick={close} />
          <div className="absolute inset-y-0 right-0 flex w-[82%] max-w-sm animate-from-right flex-col rounded-l-3xl bg-white pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] shadow-2xl motion-reduce:animate-none dark:bg-stone-900">
            <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-5 pt-4 pb-3 dark:border-stone-800">
              <h2 className="text-lg font-semibold tracking-tight">Vaste boodschappen</h2>
              <button type="button" onClick={close} className="btn-icon -mr-2" aria-label="Sluiten"><IconX /></button>
            </div>

            <FavoritesPanel className="pr-11 pl-5" />
          </div>
          <button type="button" onClick={close} className={EDGE_BUTTON} aria-label="Vaste boodschappen inklappen" title="Inklappen">
            <IconRight width={18} height={18} />
          </button>
        </div>
      )}
    </>
  );
}

/** Dezelfde lijst als vaste kolom naast de boodschappen, op brede schermen. */
export function FavoritesColumn() {
  const { favorites } = useStore();
  if (favorites === null) return null;
  return (
    <aside className="sticky top-[calc(var(--header)+0.5rem)] flex max-h-[calc(100dvh-var(--header)-1.5rem)] flex-col rounded-2xl bg-white shadow-sm ring-1 ring-black/5 max-lg:hidden dark:bg-stone-900 dark:ring-white/10" aria-label="Vaste boodschappen">
      <h2 className="px-5 pt-4 text-[0.9375rem] font-semibold">Vaste boodschappen</h2>
      <FavoritesPanel className="px-5" />
    </aside>
  );
}

/** Invoerveld en lijst; className bepaalt de zijmarges van de lijst */
function FavoritesPanel(props: { className: string }) {
  const s = useStore();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');

  const onList = new Set(s.shopping.filter((i) => !i.done).map((i) => i.text.trim().toLowerCase()));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    void s.addFavorite(text);
    setText('');
  };

  return s.favorites === null ? (
    <p className="px-5 py-6 text-sm text-stone-500">Vaste boodschappen zijn nu niet beschikbaar. Probeer het later opnieuw.</p>
  ) : (
    <>
      <form onSubmit={submit} className="flex gap-2 px-5 pt-4">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Nieuwe vaste boodschap" className="input min-w-0 flex-1" enterKeyHint="done" />
        <button type="submit" disabled={!text.trim()} className="btn-primary size-11 shrink-0 p-0" aria-label="Vaste boodschap bewaren"><IconPlus /></button>
      </form>

      <div className={`flex-1 overflow-y-auto overscroll-contain pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] ${props.className}`}>
        {s.favorites.length === 0 ? (
          <p className="py-6 text-center text-sm text-stone-500">Bewaar hier wat jullie vaak halen. Daarna zet je het met één tik op de lijst.</p>
        ) : (
          <>
            <div className="mb-1 flex items-center justify-between">
              <span className="text-xs text-stone-500">{editing ? 'Tik op × om te verwijderen' : 'Tik om op de lijst te zetten'}</span>
              <button type="button" onClick={() => setEditing(!editing)} className="py-1 text-sm font-medium text-accent-700 dark:text-accent-400">
                {editing ? 'Klaar' : 'Bewerk'}
              </button>
            </div>
            <ul className="divide-y divide-stone-100 dark:divide-stone-800">
              {s.favorites.map((f) => {
                const added = onList.has(f.text.trim().toLowerCase());
                return (
                  <li key={f.id}>
                    <button
                      type="button"
                      disabled={!editing && added}
                      onClick={() => void (editing ? s.deleteFavorite(f.id) : s.addShopping(f.text))}
                      className="flex min-h-12 w-full items-center gap-3 py-2 text-left text-[0.9375rem]"
                      aria-label={editing ? `Verwijder ${f.text} uit vaste boodschappen` : added ? `${f.text} staat op de lijst` : `Zet ${f.text} op de lijst`}
                    >
                      <span className={`min-w-0 flex-1 break-words ${!editing && added ? 'text-stone-400' : ''}`}>{f.text}</span>
                      {editing ? <IconX width={18} height={18} className="shrink-0 text-red-500" />
                        : added ? <span className="inline-flex shrink-0 items-center gap-1 text-xs text-stone-500"><IconCheck width={16} height={16} /> op lijst</span>
                        : <IconPlus className="shrink-0 text-accent-600 dark:text-accent-400" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </>
  );
}
