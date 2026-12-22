import { useEffect, useRef, useState } from 'react';
import { IconCamera } from '../components/Icons';
import { PhotoViewer } from '../components/PhotoViewer';
import { Spinner } from '../components/ui';
import { addDays, isoWeekNumber, startOfWeek, today, weekdayIndex, weekLabel } from '../lib/dates';
import { useStore } from '../lib/store';

const PAGE = 6;

/** Op zondag: volgende week heeft nog geen foto */
export function needsNextWeekPhoto(photos: Map<string, unknown>): boolean {
  const t = today();
  return weekdayIndex(t) === 6 && !photos.has(addDays(startOfWeek(t), 7));
}

/** Foto's van het fysieke planbord onder elkaar, één per week, nieuwste week bovenaan. */
export function Board() {
  const s = useStore();
  const [limit, setLimit] = useState(PAGE);
  const thisWeek = startOfWeek(today());
  const nextWeek = addDays(thisWeek, 7);
  const weeks = [...s.photos.keys()].sort().reverse();

  return (
    <div className="space-y-5 py-2">
      {(!s.photos.has(thisWeek) || !s.photos.has(nextWeek)) && (
        <div className="space-y-2">
          {!s.photos.has(thisWeek) && <UploadButton weekStart={thisWeek} label="Foto van deze week toevoegen" />}
          {!s.photos.has(nextWeek) && <UploadButton weekStart={nextWeek} label="Foto voor volgende week toevoegen" highlight={needsNextWeekPhoto(s.photos)} />}
        </div>
      )}
      {weeks.slice(0, limit).map((w) => <PhotoCard key={w} weekStart={w} />)}
      {weeks.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className="btn-secondary w-full py-3">Meer foto's tonen</button>
      )}
    </div>
  );
}

function useUpload(weekStart: string) {
  const { uploadPhoto } = useStore();
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const pick = async (files: FileList | null) => {
    const f = files?.[0];
    if (!f) return;
    setBusy(true);
    await uploadPhoto(weekStart, f);
    setBusy(false);
    if (ref.current) ref.current.value = '';
  };
  return {
    busy,
    open: () => ref.current?.click(),
    input: <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => void pick(e.target.files)} />,
  };
}

function UploadButton(props: { weekStart: string; label: string; highlight?: boolean }) {
  const upload = useUpload(props.weekStart);
  return (
    <>
      <button
        type="button"
        onClick={upload.open}
        disabled={upload.busy}
        className={`flex w-full items-center gap-3 rounded-2xl border-2 border-dashed p-3 text-left transition ${
          props.highlight
            ? 'border-accent-400 bg-accent-50 dark:border-accent-700 dark:bg-accent-950/40'
            : 'border-stone-300 hover:border-accent-400 dark:border-stone-700'
        }`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-accent-700 shadow-sm dark:bg-stone-800 dark:text-accent-400">
          {upload.busy ? <Spinner /> : <IconCamera width={20} height={20} />}
        </span>
        <span className="min-w-0">
          <span className="block text-[15px] font-medium">{props.label}</span>
          <span className="block text-xs text-stone-500">Week {isoWeekNumber(props.weekStart)} · {weekLabel(props.weekStart)}</span>
        </span>
      </button>
      {upload.input}
    </>
  );
}

function PhotoCard({ weekStart }: { weekStart: string }) {
  const { photos, photoUrl } = useStore();
  const photo = photos.get(weekStart);
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const upload = useUpload(weekStart);
  const title = `Week ${isoWeekNumber(weekStart)}`;

  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (photo) void photoUrl(photo.path).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [photo, photoUrl]);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="min-w-0 truncate text-[15px] font-semibold">
          {title} <span className="text-xs font-normal text-stone-500">{weekLabel(weekStart)}{weekStart === startOfWeek(today()) ? ' · deze week' : ''}</span>
        </h2>
        <button type="button" onClick={upload.open} disabled={upload.busy} className="shrink-0 py-1 text-sm font-medium text-accent-700 dark:text-accent-400" aria-label={`Foto van ${title} vervangen`}>
          {upload.busy ? 'Bezig…' : 'Vervangen'}
        </button>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!url}
        className="grid min-h-48 w-full place-items-center overflow-hidden rounded-2xl bg-stone-200 shadow-sm ring-1 ring-black/5 dark:bg-stone-800 dark:ring-white/10"
        aria-label={`Foto van ${title} openen`}
      >
        {url ? <img src={url} alt="" className="w-full" /> : <Spinner />}
      </button>
      {upload.input}
      {open && url && <PhotoViewer url={url} title={`Planbord ${title.toLowerCase()}`} onClose={() => setOpen(false)} />}
    </section>
  );
}
