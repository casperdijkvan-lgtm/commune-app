import { useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { IconX } from './Icons';

const MAX = 6;
interface View { scale: number; x: number; y: number }
interface Point { x: number; y: number }
const FIT: View = { scale: 1, x: 0, y: 0 };

/** Foto schermvullend: knijpen of dubbeltikken om te zoomen, slepen om te verschuiven, omlaag vegen om te sluiten. */
export function PhotoViewer({ url, title, onClose }: { url: string; title: string; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const lastTap = useRef<(Point & { at: number }) | null>(null);
  const moved = useRef(false);
  const [view, setView] = useState<View>(FIT);
  /** Begin van een veeg met één vinger op een niet-ingezoomde foto */
  const swipe = useRef<(Point & { at: number }) | null>(null);
  const [pull, setPull] = useState(0);
  const [touching, setTouching] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  /** Houd de foto binnen beeld */
  const clamp = (v: View): View => {
    const scale = Math.min(MAX, Math.max(1, v.scale));
    const maxX = Math.max(0, (img.current!.offsetWidth * scale - box.current!.clientWidth) / 2);
    const maxY = Math.max(0, (img.current!.offsetHeight * scale - box.current!.clientHeight) / 2);
    return { scale, x: Math.min(maxX, Math.max(-maxX, v.x)), y: Math.min(maxY, Math.max(-maxY, v.y)) };
  };

  /** Schermpositie ten opzichte van het midden van het vak */
  const fromCenter = (p: Point): Point => {
    const r = box.current!.getBoundingClientRect();
    return { x: p.x - r.left - r.width / 2, y: p.y - r.top - r.height / 2 };
  };

  /** Zoom zo dat het punt `from` op `to` terechtkomt */
  const zoom = (v: View, factor: number, from: Point, to: Point): View => {
    const scale = Math.min(MAX, Math.max(1, v.scale * factor));
    const k = scale / v.scale;
    return clamp({ scale, x: to.x - (from.x - v.x) * k, y: to.y - (from.y - v.y) * k });
  };

  const onDown = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 0) {
      moved.current = false;
      swipe.current = view.scale === 1 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null;
    } else {
      moved.current = true; // tweede vinger: geen tik en geen veeg
      swipe.current = null;
      setPull(0);
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setTouching(true);
  };

  const onMove = (e: PointerEvent) => {
    const before = pointers.current.get(e.pointerId);
    if (!before) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (!other && !moved.current && Math.hypot(now.x - before.x, now.y - before.y) < 6) return;
    moved.current = true;
    pointers.current.set(e.pointerId, now);
    if (other) {
      const mid = (p: Point) => fromCenter({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 });
      const dist = (p: Point) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      setView((v) => zoom(v, dist(now) / dist(before), mid(before), mid(now)));
    } else if (swipe.current) {
      setPull(Math.max(0, now.y - swipe.current.y));
    } else {
      setView((v) => clamp({ ...v, x: v.x + now.x - before.x, y: v.y + now.y - before.y }));
    }
  };

  const onEnd = (e: PointerEvent) => {
    if (!pointers.current.delete(e.pointerId) || pointers.current.size > 0) return;
    setTouching(false);
    const start = swipe.current;
    swipe.current = null;
    setPull(0);
    if (start && moved.current && e.type === 'pointerup') {
      const dy = e.clientY - start.y;
      const fast = dy > 40 && dy / Math.max(1, e.timeStamp - start.at) > 0.5;
      if ((dy > 120 || fast) && dy > Math.abs(e.clientX - start.x)) { onClose(); return; }
    }
    if (moved.current || e.type === 'pointercancel') { lastTap.current = null; return; }
    const tap = { x: e.clientX, y: e.clientY, at: e.timeStamp };
    const prev = lastTap.current;
    if (prev && tap.at - prev.at < 320 && Math.hypot(tap.x - prev.x, tap.y - prev.y) < 40) {
      lastTap.current = null;
      const p = fromCenter(tap);
      setView((v) => (v.scale > 1 ? FIT : zoom(v, 2.5, p, p)));
    } else {
      lastTap.current = tap;
    }
  };

  const onWheel = (e: WheelEvent) => {
    const p = fromCenter({ x: e.clientX, y: e.clientY });
    const factor = Math.exp(-e.deltaY / 300);
    setView((v) => zoom(v, factor, p, p));
  };

  return (
    <div className="fixed inset-0 z-[70] flex animate-fade flex-col" style={{ backgroundColor: `rgb(0 0 0 / ${Math.max(0.4, 1 - pull / 500)})` }} role="dialog" aria-modal="true" aria-label={title}>
      <div className="z-10 flex items-center justify-between pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-3 pl-[max(1.25rem,env(safe-area-inset-left))] text-white">
        <span className="font-medium">{title}</span>
        <button type="button" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-white/15" aria-label="Sluiten"><IconX /></button>
      </div>
      <div
        ref={box}
        className="grid min-h-0 flex-1 touch-none place-items-center overflow-hidden select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
        onWheel={onWheel}
      >
        <img
          ref={img}
          src={url}
          alt={title}
          draggable={false}
          className="max-h-full min-h-0 max-w-full min-w-0 object-contain [-webkit-touch-callout:none]"
          style={{ transform: `translate(${view.x}px, ${view.y + pull}px) scale(${view.scale})`, transition: touching ? 'none' : 'transform 180ms ease-out' }}
        />
      </div>
      <p className="z-10 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-white/60">Knijp of dubbeltik om te zoomen, veeg omlaag om te sluiten</p>
    </div>
  );
}
