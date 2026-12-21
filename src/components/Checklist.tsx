import { useState, type FormEvent, type ReactNode } from 'react';
import { IconCheck, IconPlus, IconX } from './Icons';
import { SortableList } from './SortableList';
import { Empty } from './ui';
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
}) {
  const [text, setText] = useState('');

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
        onClick={() => props.onToggle(item)}
        className="flex min-h-13 flex-1 items-center gap-3 py-2 pl-1 text-left"
      >
        <span
          className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition ${
            item.done ? 'border-accent-600 bg-accent-600 text-white' : 'border-stone-300 dark:border-stone-600'
          }`}
        >
          {item.done && <IconCheck width={14} height={14} strokeWidth={3} />}
        </span>
        <span className={`text-[15px] leading-snug ${item.done ? 'text-stone-500 line-through' : ''}`}>{item.text}</span>
      </button>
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
    <div className="space-y-4 pb-16">
      <form
        onSubmit={submit}
        className="fixed inset-x-0 bottom-[calc(4.4rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-2xl px-4 pb-2"
      >
        <div className="flex items-center gap-2 rounded-2xl bg-white p-1.5 shadow-lg ring-1 ring-black/5 focus-within:ring-2 focus-within:ring-accent-500 dark:bg-stone-900 dark:ring-white/10">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={props.placeholder}
            enterKeyHint="done"
            className="min-w-0 flex-1 bg-transparent px-3 py-2 text-[15px] outline-none placeholder:text-stone-400"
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
