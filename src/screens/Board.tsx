import { useEffect, useRef, useState } from 'react';
import { IconCamera, IconExpand, IconX } from '../components/Icons';
import { Spinner } from '../components/ui';
import { useWeek, WeekPager } from '../components/WeekPager';
import { addDays, isoWeekNumber, startOfWeek, today, weekdayIndex, weekLabel } from '../lib/dates';
import { useStore } from '../lib/store';

const PAGE = 6;

/** Op zondag: volgende week heeft nog geen foto */
export function needsNextWeekPhoto(photos: Map<string, unknown>): boolean {
  const t = today();
  return weekdayIndex(t) === 6 && !photos.has(addDays(startOfWeek(t), 7));
}

/** Foto's van het fysieke planbord, één per week. */
export function Board() {
  const s = useStore();
  const week = useWeek();
  const { weekStart } = week;
  const [limit, setLimit] = useState(PAGE);
  const thisWeek = startOfWeek(today());
  const others = [...s.photos.keys()].filter((w) => w !== weekStart).sort().reverse();

  return (
    <WeekPager week={week}>
      <div className="space-y-3">
        <PhotoCard weekStart={weekStart} />
        {weekStart === thisWeek && needsNextWeekPhoto(s.photos) && <PhotoCard weekStart={addDays(thisWeek, 7)} prompt />}
      </div>

      {others.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 px-1 text-sm font-semibold text-stone-500">Andere weken</h2>
          <div className="grid grid-cols-3 gap-2">
            {others.slice(0, limit).map((w) => (
              <Thumb key={w} weekStart={w} onClick={() => { week.goTo(w); window.scrollTo({ top: 0 }); }} />
            ))}
          </div>
          {others.length > limit && (
            <button type="button" onClick={() => setLimit(limit + PAGE)} className="mt-3 w-full py-2 text-sm font-medium text-accent-700 dark:text-accent-400">
              Meer foto's tonen
            </button>
          )}
        </section>
      )}
    </WeekPager>
  );
}

function usePhotoUrl(weekStart: string): string | null {
  const { photos, photoUrl } = useStore();
  const photo = photos.get(weekStart);
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (photo) void photoUrl(photo.path).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [photo, photoUrl]);
  return url;
}

function Thumb(props: { weekStart: string; onClick(): void }) {
  const url = usePhotoUrl(props.weekStart);
  const nr = isoWeekNumber(props.weekStart);
  return (
    <button type="button" onClick={props.onClick} className="min-w-0 text-left" aria-label={`Foto van week ${nr} bekijken`}>
      <span className="block aspect-square overflow-hidden rounded-xl bg-stone-200 ring-1 ring-black/5 dark:bg-stone-800 dark:ring-white/10">
        {url && <img src={url} alt="" loading="lazy" className="size-full object-cover" />}
      </span>
      <span className="mt-1 block truncate px-0.5 text-xs font-medium">Week {nr}</span>
      <span className="block truncate px-0.5 text-[11px] text-stone-500">{weekLabel(props.weekStart)}</span>
    </button>
  );
}

function PhotoCard({ weekStart, prompt }: { weekStart: string; prompt?: boolean }) {
  const s = useStore();
  const photo = s.photos.get(weekStart);
  const url = usePhotoUrl(weekStart);
  const [busy, setBusy] = useState(false);
  const [zoom, setZoom] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    await s.uploadPhoto(weekStart, f);
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  const fileInput = (
    <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files)} />
  );

  if (!photo || prompt) {
    return (
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className={`flex w-full items-center gap-4 rounded-3xl border-2 border-dashed p-4 text-left transition ${
          prompt
            ? 'border-accent-400 bg-accent-50 hover:bg-accent-100 dark:border-accent-700 dark:bg-accent-950/40'
            : 'border-stone-300 hover:border-accent-400 hover:bg-white dark:border-stone-700 dark:hover:bg-stone-900'
        }`}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white text-accent-700 shadow-sm dark:bg-stone-800 dark:text-accent-400">
          {busy ? <Spinner /> : <IconCamera width={24} height={24} />}
        </span>
        <span>
          <span className="block font-medium">{prompt ? 'Foto van het planbord voor volgende week' : 'Foto van het planbord toevoegen'}</span>
          <span className="block text-sm text-stone-500">
            {prompt ? `Week ${isoWeekNumber(weekStart)} begint morgen` : 'Eén foto per week, zichtbaar voor iedereen'}
          </span>
        </span>
        {fileInput}
      </button>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl bg-stone-200 shadow-sm ring-1 ring-black/5 dark:bg-stone-800">
      {url ? (
        <button type="button" onClick={() => setZoom(true)} className="block w-full" aria-label="Foto vergroten">
          <img src={url} alt={`Planbord week ${isoWeekNumber(weekStart)}`} className="max-h-[60dvh] w-full object-contain" />
        </button>
      ) : (
        <div className="grid h-48 place-items-center"><Spinner /></div>
      )}
      <div className="absolute right-2 bottom-2 flex gap-2">
        <button type="button" onClick={() => setZoom(true)} className="chip-glass" aria-label="Vergroten"><IconExpand width={16} height={16} /></button>
        <button type="button" onClick={() => input.current?.click()} className="chip-glass" disabled={busy}>
          {busy ? <Spinner /> : <><IconCamera width={16} height={16} /> Vervangen</>}
        </button>
      </div>
      {fileInput}
      {zoom && url && <Lightbox url={url} onClose={() => setZoom(false)} />}
    </div>
  );
}

function Lightbox({ url, onClose }: { url: string; onClose(): void }) {
  const [full, setFull] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black animate-fade" role="dialog" aria-modal="true" aria-label="Foto van het planbord">
      <div className="flex justify-end p-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button onClick={onClose} className="grid size-10 place-items-center rounded-full bg-white/15 text-white" aria-label="Sluiten"><IconX /></button>
      </div>
      <div className={`flex-1 overflow-auto ${full ? '' : 'grid place-items-center'}`} onClick={() => setFull(!full)}>
        <img src={url} alt="Planbord" className={full ? 'max-w-none' : 'max-h-full max-w-full object-contain'} />
      </div>
      <p className="pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center text-xs text-white/60">Tik om in of uit te zoomen</p>
    </div>
  );
}
