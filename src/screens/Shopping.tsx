import { useMemo } from 'react';
import { Checklist } from '../components/Checklist';
import { FavoritesDrawer } from '../components/FavoritesDrawer';
import { IconCart } from '../components/Icons';
import { useStore } from '../lib/store';

export function Shopping() {
  const s = useStore();
  const open = useMemo(() => s.shopping.filter((i) => !i.done).sort((a, b) => a.created_at.localeCompare(b.created_at)), [s.shopping]);
  const done = useMemo(() => s.shopping.filter((i) => i.done).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? '')), [s.shopping]);
  return (
    <>
      {/* ruimte rechts zodat het uitschuifknopje niet over de kruisjes valt */}
      <div className="pr-5">
        <Checklist
          placeholder="Wat moet er gehaald worden?"
          open={open}
          done={done}
          emptyIcon={<IconCart width={26} height={26} />}
          emptyTitle="Niks nodig"
          emptyText="Zet hier wat er op is. Iedereen ziet het meteen."
          onAdd={s.addShopping}
          onToggle={s.toggleShopping}
          onEdit={(i, text) => void s.editShopping(i.id, text)}
          onDelete={s.deleteShopping}
          onClearDone={s.clearShoppingDone}
        />
      </div>
      <FavoritesDrawer />
    </>
  );
}
