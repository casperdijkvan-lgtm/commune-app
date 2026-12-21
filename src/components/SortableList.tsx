import { useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';

interface DragState {
  id: string;
  from: number;
  to: number;
  startY: number;
  dy: number;
  tops: number[];
  heights: number[];
  shift: number;
}

/**
 * Lijst die je met een sleepgreep kunt herordenen. Werkt met muis en touch
 * (pointer events); alleen de greep start het slepen, zodat scrollen gewoon werkt.
 */
export function SortableList<T extends { id: string }>(props: {
  items: T[];
  onReorder(ids: string[]): void;
  renderItem(item: T, handle: ReactNode, dragging: boolean): ReactNode;
}) {
  const { items } = props;
  const refs = useRef(new Map<string, HTMLDivElement>());
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  const update = (d: DragState | null) => { dragRef.current = d; setDrag(d); };

  const onDown = (e: RPointerEvent, id: string, index: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const rects = items.map((it) => refs.current.get(it.id)!.getBoundingClientRect());
    const gap = rects.length > 1 ? Math.max(0, rects[1].top - rects[0].bottom) : 0;
    update({
      id, from: index, to: index, startY: e.clientY, dy: 0,
      tops: rects.map((r) => r.top), heights: rects.map((r) => r.height),
      shift: rects[index].height + gap,
    });
    navigator.vibrate?.(10);
  };

  const onMove = (e: RPointerEvent) => {
    const d = dragRef.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    const center = d.tops[d.from] + d.heights[d.from] / 2 + dy;
    let to = 0;
    for (let i = 0; i < d.tops.length; i++) {
      if (i === d.from) continue;
      if (d.tops[i] + d.heights[i] / 2 < center) to++;
    }
    update({ ...d, dy, to });
  };

  const onUp = () => {
    const d = dragRef.current;
    if (!d) return;
    update(null);
    if (d.to !== d.from) {
      const ids = items.map((i) => i.id);
      const [moved] = ids.splice(d.from, 1);
      ids.splice(d.to, 0, moved);
      props.onReorder(ids);
    }
  };

  const offsetFor = (index: number): number => {
    if (!drag) return 0;
    if (index === drag.from) return drag.dy;
    if (drag.from < drag.to && index > drag.from && index <= drag.to) return -drag.shift;
    if (drag.to < drag.from && index >= drag.to && index < drag.from) return drag.shift;
    return 0;
  };

  return (
    <div className="flex flex-col gap-2">
      {items.map((item, index) => {
        const isDragging = drag?.id === item.id;
        const handle = (
          <button
            type="button"
            aria-label="Verslepen"
            className="grid size-9 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-stone-400 active:cursor-grabbing hover:text-stone-600 dark:hover:text-stone-300"
            onPointerDown={(e) => onDown(e, item.id, index)}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" />
              <circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" />
              <circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" />
            </svg>
          </button>
        );
        return (
          <div
            key={item.id}
            ref={(el) => { if (el) refs.current.set(item.id, el); else refs.current.delete(item.id); }}
            style={{
              transform: `translateY(${offsetFor(index)}px)`,
              transition: isDragging || !drag ? 'none' : 'transform 180ms ease',
              zIndex: isDragging ? 10 : undefined,
              position: 'relative',
            }}
          >
            {props.renderItem(item, handle, isDragging)}
          </div>
        );
      })}
    </div>
  );
}
