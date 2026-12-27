import { useMemo } from 'react';
import { Checklist } from '../components/Checklist';
import { FavoritesColumn, FavoritesDrawer } from '../components/FavoritesDrawer';
import { IconCart } from '../components/Icons';
import { useNewItems } from '../lib/seen';
import { useStore } from '../lib/store';

export function Shopping() {
  const s = useStore();
  const isNew = useNewItems('boodschappen', s.shopping);
  const open = useMemo(() => s.shopping.filter((i) => !i.done).sort((a, b) => a.created_at.localeCompare(b.created_at)), [s.shopping]);
  const done = useMemo(() => s.shopping.filter((i) => i.done).sort((a, b) => (b.done_at ?? '').localeCompare(a.done_at ?? '')), [s.shopping]);
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-8">
      {/* ruimte rechts zodat het uitschuifknopje niet over de kruisjes valt */}
      <div className="max-lg:pr-[calc(36px+env(safe-area-inset-right)-var(--inset-r))]">
        <Checklist
          placeholder="Wat moet er gehaald worden?"
          open={open}
          done={done}
          emptyIcon={<IconCart width={26} height={26} />}
          emptyTitle="Niks nodig"
          emptyText="Zet hier wat er op is. Iedereen ziet het meteen."
          isNew={isNew}
          onAdd={s.addShopping}
          onToggle={s.toggleShopping}
          onEdit={(i, text) => void s.editShopping(i.id, text)}
          onDelete={s.deleteShopping}
          onClearDone={s.clearShoppingDone}
        />
      </div>
      {/* genoeg breedte: vaste boodschappen staan ernaast, zonder uitschuiven */}
      <FavoritesColumn />
      <FavoritesDrawer />
    </div>
  );
}
