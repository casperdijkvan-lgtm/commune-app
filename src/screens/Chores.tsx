import { useMemo } from 'react';
import { Checklist } from '../components/Checklist';
import { IconChores } from '../components/Icons';
import { useStore } from '../lib/store';

export function Chores() {
  const s = useStore();
  const open = useMemo(() => s.chores.filter((c) => !c.done), [s.chores]);
  const done = useMemo(() => s.chores.filter((c) => c.done).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? '')), [s.chores]);
  return (
    <>
      <Checklist
        placeholder="Nieuw klusje…"
        open={open}
        done={done}
        emptyIcon={<IconChores width={26} height={26} />}
        emptyTitle="Geen klusjes"
        emptyText="Voeg klusjes toe en sleep ze in volgorde van belangrijkheid."
        onAdd={s.addChore}
        onToggle={s.toggleChore}
        onDelete={s.deleteChore}
        onClearDone={s.clearChoresDone}
        onReorder={(ids) => void s.reorderChores(ids)}
      />
      {open.length > 1 && <p className="mt-4 text-center text-xs text-stone-500">Sleep aan ⠿ om de volgorde te veranderen</p>}
    </>
  );
}
