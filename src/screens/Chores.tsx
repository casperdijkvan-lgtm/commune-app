import { useMemo } from 'react';
import { Checklist } from '../components/Checklist';
import { IconChores } from '../components/Icons';
import { momentLabel } from '../lib/dates';
import { useNewItems } from '../lib/seen';
import { useStore } from '../lib/store';
import type { Chore } from '../lib/types';

export function Chores() {
  const s = useStore();
  const isNew = useNewItems('klusjes', s.chores);
  const open = useMemo(() => s.chores.filter((c) => !c.done), [s.chores]);
  const done = useMemo(() => s.chores.filter((c) => c.done).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? '')), [s.chores]);
  const addedBy = (c: Chore) => {
    const who = c.created_by === null ? undefined
      : c.created_by === s.userId ? 'jou'
      : s.persons.find((p) => p.user_id === c.created_by)?.name;
    return `Toegevoegd ${who ? `door ${who}, ` : ''}${momentLabel(c.created_at)}`;
  };
  return (
    <>
      <Checklist
        placeholder="Nieuw klusje…"
        open={open}
        done={done}
        emptyIcon={<IconChores width={26} height={26} />}
        emptyTitle="Geen klusjes"
        emptyText="Voeg klusjes toe en sleep ze in volgorde van belangrijkheid."
        isNew={isNew}
        onAdd={s.addChore}
        onToggle={s.toggleChore}
        onDelete={s.deleteChore}
        onClearDone={s.clearChoresDone}
        onEdit={(c, text) => void s.editChore(c.id, text)}
        details={addedBy}
        onReorder={(ids) => void s.reorderChores(ids)}
      />
      {open.length > 1 && <p className="mt-4 text-center text-xs text-stone-500">Sleep aan ⠿ om de volgorde te veranderen</p>}
    </>
  );
}
