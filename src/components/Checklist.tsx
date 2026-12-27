import { useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, type TouchEvent } from 'react';
import { IconCheck, IconPlus, IconX } from './Icons';
import { SortableList } from './SortableList';
import { Empty, NewTag } from './ui';
import { focusInPlace } from '../lib/keyboard';
import type { ListItem } from '../lib/types';

/** Gedeelde lijstweergave voor boodschappen en klusjes. Afgevinkt zakt naar beneden. */
export function Checklist<T extends ListItem>(props: {
  placeholder: string;
  open: T[];
  done: T[];
  emptyIcon: ReactNode;
  emptyTitle: string;
  emptyText: string;
  onAdd(text: string): void;
  onToggle(item: T): void;
  onDelete(id: string): void;
  onClearDone(): void;
  onReorder?(ids: string[]): void;
  onEdit(item: T, text: string): void;
  isNew(item: T): boolean;
  /** Extra regel per item, alleen zichtbaar tijdens het aanpassen */
  details?(item: T): string;
}) {
  const [text, setText] = useState('');
  const [editId, setEditId] = useState<string | null>(null);

  const touchY = useRef(0);
  const onTouchEnd = (e: TouchEvent<HTMLInputElement>) => {
    if (document.activeElement === e.currentTarget || Math.abs(e.changedTouches[0].clientY - touchY.current) > 10) return;
    e.preventDefault();
    focusInPlace(e.currentTarget);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    props.onAdd(text);
    setText('');
  };

  const row = (item: T, handle?: ReactNode, dragging = false) => (
    <div
      className={`group flex items-center gap-1 rounded-2xl bg-white pr-1 pl-2 ring-1 ring-black/5 transition dark:bg-stone-900 dark:ring-white/10 ${
        dragging ? 'scale-[1.02] shadow-xl ring-accent-500/40' : 'shadow-sm'
      } ${item.done ? 'opacity-60' : ''}`}
    >
      {handle}
      <button
        type="button"
        role="checkbox"
        aria-checked={item.done}
        aria-label={item.text}
        onClick={() => props.onToggle(item)}
        className="grid h-13 w-10 shrink-0 place-items-center"
      >
        <span
          className={`grid size-6 place-items-center rounded-full border-2 transition ${
            item.done ? 'border-accent-600 bg-accent-600 text-white' : 'border-stone-300 dark:border-stone-600'
          }`}
        >
          {item.done && <IconCheck width={14} height={14} strokeWidth={3} />}
        </span>
      </button>
      {editId === item.id ? (
        <div className="min-w-0 flex-1 py-2">
          <EditText
            text={item.text}
            onSave={(t) => props.onEdit(item, t)}
            onClose={() => setEditId((id) => (id === item.id ? null : id))}
          />
          {props.details && <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">{props.details(item)}</p>}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setEditId(item.id)}
          aria-label={`Bewerk ${item.text}${!item.done && props.isNew(item) ? ' (nieuw)' : ''}`}
          className={`min-h-13 min-w-0 flex-1 py-2 text-left text-[0.9375rem] leading-snug wrap-anywhere ${item.done ? 'text-stone-500 line-through' : ''}`}
        >
          {item.text}
          {!item.done && props.isNew(item) && <> <NewTag /></>}
        </button>
      )}
      <button
        type="button"
        onClick={() => props.onDelete(item.id)}
        className="btn-icon text-stone-300 hover:text-red-500 dark:text-stone-600"
        aria-label={`Verwijder ${item.text}`}
      >
        <IconX width={18} height={18} />
      </button>
    </div>
  );

  return (
    <div className="space-y-4 max-md:pb-16">
      <form
        onSubmit={submit}
        className="kb-dock z-30 max-md:fixed max-md:inset-x-0 max-md:bottom-[var(--chrome-bottom)] max-md:mx-auto max-md:max-w-[44rem] max-md:pr-[var(--inset-r)] max-md:pb-2 max-md:pl-[var(--inset-l)]"
      >
        <div className="flex items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lg ring-1 md:shadow-sm ring-black/5 focus-within:ring-2 focus-within:ring-accent-500 dark:bg-stone-900 dark:ring-white/10">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onTouchStart={(e) => { touchY.current = e.touches[0].clientY; }}
            onTouchEnd={onTouchEnd}
            placeholder={props.placeholder}
            enterKeyHint="done"
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-base outline-none placeholder:text-stone-400"
          />
          <button type="submit" disabled={!text.trim()} className="btn-primary size-10 p-0" aria-label="Toevoegen">
            <IconPlus />
          </button>
        </div>
      </form>

      {props.open.length === 0 && props.done.length === 0 && (
        <Empty icon={props.emptyIcon} title={props.emptyTitle} text={props.emptyText} />
      )}

      {props.onReorder ? (
        <SortableList items={props.open} onReorder={props.onReorder} renderItem={(item, handle, dragging) => row(item, handle, dragging)} />
      ) : (
        <div className="flex flex-col gap-2">{props.open.map((i) => <div key={i.id}>{row(i, <span className="w-1" />)}</div>)}</div>
      )}

      {props.done.length > 0 && (
        <div className="pt-2">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold tracking-wide text-stone-500 uppercase">Afgevinkt · {props.done.length}</span>
            <button type="button" onClick={props.onClearDone} className="text-sm font-medium text-accent-700 hover:underline dark:text-accent-400">
              Wis afgevinkt
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {props.done.map((i) => <div key={i.id}>{row(i, props.onReorder ? <span className="w-9" /> : <span className="w-1" />)}</div>)}
          </div>
        </div>
      )}
    </div>
  );
}

/** Tekst ter plekke aanpassen: Enter of ergens anders tikken bewaart, Escape of een leeg veld laat het zoals het was. */
function EditText(props: { text: string; onSave(text: string): void; onClose(): void }) {
  const [text, setText] = useState(props.text);
  const ref = useRef<HTMLTextAreaElement>(null);
  const cancelled = useRef(false);

  useLayoutEffect(() => {
    const el = ref.current!;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  useLayoutEffect(() => {
    const el = ref.current!;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={text}
      onChange={(e) => setText(e.target.value.replace(/\n/g, ' '))}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') cancelled.current = true;
        if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.currentTarget.blur(); }
      }}
      onBlur={() => {
        const clean = text.trim();
        if (!cancelled.current && clean && clean !== props.text) props.onSave(clean);
        // even wachten: zou de rij meteen krimpen, dan mist de tik die het veld verliet zijn doel
        window.setTimeout(props.onClose, 150);
      }}
      enterKeyHint="done"
      aria-label="Tekst aanpassen"
      className="block w-full resize-none overflow-hidden bg-transparent text-base leading-snug outline-none"
    />
  );
}
