import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { FULL_CROP, isFullCrop, type Crop } from '../lib/image';

/** Zo ver van een rand mag je vinger zitten om hem vast te pakken */
const REACH = 28;
const MIN_SIZE = 64;

interface Grab { id: number; x: number; y: number; from: Crop; dx: -1 | 0 | 1; dy: -1 | 0 | 1 }

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Welke rand is vastgepakt: -1 = links/boven, 1 = rechts/onder, 0 = geen */
function edge(pos: number, start: number, end: number): -1 | 0 | 1 {
  const a = Math.abs(pos - start);
  const b = Math.abs(pos - end);
  if (Math.min(a, b) > REACH) return 0;
  return a <= b ? -1 : 1;
}

/** Foto schermvullend met een kader: sleep randen of hoeken om bij te snijden, of het kader zelf om te verschuiven. */
export function PhotoCropper(props: { file: Blob; title: string; onSave(crop: Crop): Promise<boolean>; onClose(): void }) {
  const { file, onClose } = props;
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLDivElement>(null);
  const grab = useRef<Grab | null>(null);
  const [url, setUrl] = useState<string>();
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  const [crop, setCrop] = useState<Crop>(FULL_CROP);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setRoom({ w: el.clientWidth - 48, h: el.clientHeight - 48 });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [busy, onClose]);

  const fit = natural ? Math.min(room.w / natural.w, room.h / natural.h) : 0;
  const w = natural ? natural.w * fit : 0;
  const h = natural ? natural.h * fit : 0;

  const onDown = (e: PointerEvent) => {
    if (grab.current || !natural || busy) return;
    const r = area.current!.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    const [l, t, rt, b] = [crop.x * w, crop.y * h, (crop.x + crop.w) * w, (crop.y + crop.h) * h];
    if (x < l - REACH || x > rt + REACH || y < t - REACH || y > b + REACH) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: crop, dx: edge(x, l, rt), dy: edge(y, t, b) };
  };

  const onMove = (e: PointerEvent) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    /** Nieuwe [begin, lengte] langs één as, in delen van de foto */
    const axis = (start: number, len: number, delta: number, side: -1 | 0 | 1, moving: boolean, min: number): [number, number] => {
      const end = start + len;
      if (moving) return [clamp(start + delta, 0, 1 - len), len];
      if (side === -1) { const s = clamp(start + delta, 0, end - min); return [s, end - s]; }
      if (side === 1) return [start, clamp(end + delta, start + min, 1) - start];
      return [start, len];
    };
    const moving = g.dx === 0 && g.dy === 0;
    const [x, cw] = axis(g.from.x, g.from.w, (e.clientX - g.x) / w, g.dx, moving, Math.min(1, MIN_SIZE / w));
    const [y, ch] = axis(g.from.y, g.from.h, (e.clientY - g.y) / h, g.dy, moving, Math.min(1, MIN_SIZE / h));
    setCrop({ x, y, w: cw, h: ch });
  };

  const onEnd = (e: PointerEvent) => { if (grab.current?.id === e.pointerId) grab.current = null; };

  const save = async () => {
    setBusy(true);
    // bij een fout blijft het kader staan, zodat je het opnieuw kunt proberen
    if (await props.onSave(crop)) onClose();
    else setBusy(false);
  };

  const frame = { left: crop.x * w, top: crop.y * h, width: crop.w * w, height: crop.h * h };

  return (
    <div className="fixed inset-0 z-[70] flex animate-fade flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="flex items-center justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pb-2 pl-[max(1rem,env(safe-area-inset-left))]">
        <button type="button" onClick={onClose} disabled={busy} className="min-h-11 disabled:opacity-40">Annuleren</button>
        <span className="min-w-0 truncate font-medium">{props.title}</span>
        <button type="button" onClick={() => void save()} disabled={busy || !natural} className="btn-primary min-h-11 rounded-full">
          {busy ? 'Bezig…' : 'Opslaan'}
        </button>
      </div>
      <div
        ref={box}
        className="grid min-h-0 flex-1 touch-none place-items-center overflow-hidden select-none"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onEnd}
        onPointerCancel={onEnd}
      >
        {failed ? (
          <p className="px-8 text-center text-white/70">Deze foto kan niet worden geopend. Kies een andere.</p>
        ) : url && (
          <div ref={area} className="relative" style={{ width: w, height: h }}>
            <img
              src={url}
              alt=""
              draggable={false}
              onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
              onError={() => setFailed(true)}
              className="size-full max-w-none [-webkit-touch-callout:none]"
            />
            {natural && (
              <>
                <div className="absolute inset-0 overflow-hidden">
                  <div className="absolute shadow-[0_0_0_9999px_rgb(0_0_0/0.6)] ring-1 ring-white" style={frame} />
                </div>
                <div className="absolute" style={frame} data-crop-frame>
                  <span className="absolute -top-0.5 -left-0.5 size-6 border-t-4 border-l-4 border-white" />
                  <span className="absolute -top-0.5 -right-0.5 size-6 border-t-4 border-r-4 border-white" />
                  <span className="absolute -bottom-0.5 -left-0.5 size-6 border-b-4 border-l-4 border-white" />
                  <span className="absolute -right-0.5 -bottom-0.5 size-6 border-r-4 border-b-4 border-white" />
                </div>
              </>
            )}
          </div>
        )}
      </div>
      <div className="flex min-h-11 items-center justify-center gap-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-xs text-white/60">
        {isFullCrop(crop) ? 'Sleep aan een rand of hoek om bij te snijden' : (
          <button type="button" onClick={() => setCrop(FULL_CROP)} disabled={busy} className="min-h-11 px-3 text-sm font-medium text-white">Hele foto</button>
        )}
      </div>
    </div>
  );
}
