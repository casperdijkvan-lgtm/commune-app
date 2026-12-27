import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { IconX } from './Icons';

/**
 * Het deel van het scherm boven het toetsenbord. iOS maakt de pagina niet kleiner als het
 * toetsenbord opent, dus een venster onderaan zou er anders achter verdwijnen.
 */
function useVisibleArea(active: boolean): CSSProperties | undefined {
  const [area, setArea] = useState<CSSProperties>();
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const update = () => {
      // bij handmatig inzoomen is het zichtbare deel ook kleiner; dan niets verschuiven
      setArea(vv.scale > 1.01 ? undefined : { top: vv.offsetTop, height: vv.height, bottom: 'auto' });
    };
    update();
    vv.addEventListener('resize', update);
    vv.addEventListener('scroll', update);
    return () => {
      vv.removeEventListener('resize', update);
      vv.removeEventListener('scroll', update);
      setArea(undefined);
    };
  }, [active]);
  return area;
}

/** Bij iets dat een huisgenoot heeft toegevoegd sinds je laatste bezoek */
export function NewTag() {
  return (
    <span className="inline-block rounded-full bg-red-500 px-1.5 align-[0.1em] text-[0.6875rem] leading-[1.125rem] font-semibold text-white no-underline">Nieuw</span>
  );
}

export function Sheet(props: { open: boolean; onClose(): void; title: string; children: ReactNode; full?: boolean }) {
  const { open, onClose } = props;
  const area = useVisibleArea(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" style={area} role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px] animate-fade" onClick={onClose} />
      <div
        className={`relative flex w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl animate-up sm:rounded-3xl dark:bg-stone-900 ${
          props.full ? 'h-[94%] sm:h-[88%]' : 'max-h-[92%]'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 px-5 pt-4 pb-3 dark:border-stone-800">
          <h2 className="text-lg font-semibold tracking-tight">{props.title}</h2>
          <button onClick={onClose} className="btn-icon -mr-2" aria-label="Sluiten"><IconX /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {props.children}
        </div>
      </div>
    </div>
  );
}

export function Field(props: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-sm font-medium text-stone-600 dark:text-stone-400">{props.label}</span>
      {props.children}
      {props.hint && <span className="mt-1 block text-xs text-stone-500">{props.hint}</span>}
    </label>
  );
}

export function Segmented<T extends string>(props: { value: T; options: { value: T; label: string }[]; onChange(v: T): void }) {
  return (
    <div className="grid grid-cols-2 rounded-2xl bg-stone-100 p-1 dark:bg-stone-800">
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => props.onChange(o.value)}
          className={`rounded-xl px-3 py-2 text-sm font-medium transition ${
            props.value === o.value
              ? 'bg-white text-stone-900 shadow-sm dark:bg-stone-700 dark:text-white'
              : 'text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="pointer-events-none fixed right-0 bottom-[calc(var(--chrome-bottom)+1.25rem)] left-[var(--sidebar)] z-[80] flex justify-center px-4">
      <div className="animate-up rounded-2xl bg-stone-900 px-4 py-2.5 text-sm text-white shadow-lg dark:bg-stone-100 dark:text-stone-900">
        {message}
      </div>
    </div>
  );
}

export function Empty(props: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center text-stone-500">
      <div className="mb-3 grid size-14 place-items-center rounded-2xl bg-stone-100 text-stone-400 dark:bg-stone-800">{props.icon}</div>
      <p className="font-medium text-stone-700 dark:text-stone-300">{props.title}</p>
      {props.text && <p className="mt-1 text-sm">{props.text}</p>}
    </div>
  );
}

export function Spinner() {
  return <div className="size-6 animate-spin rounded-full border-2 border-stone-300 border-t-accent-600" />;
}

export function Section(props: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section className="mb-7">
      <h3 className="mb-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">{props.title}</h3>
      {props.hint && <p className="mb-3 text-sm text-stone-500">{props.hint}</p>}
      <div className={props.hint ? '' : 'mt-2'}>{props.children}</div>
    </section>
  );
}
