import { useCallback, useEffect, useRef, useState } from 'react';
import { IconCamera, IconCrop } from '../components/Icons';
import { PhotoCropper } from '../components/PhotoCropper';
import { PhotoViewer } from '../components/PhotoViewer';
import { Spinner } from '../components/ui';
import { addDays, isoWeekNumber, startOfWeek, today, weekdayIndex, weekLabel } from '../lib/dates';
import { isFullCrop } from '../lib/image';
import { useStore } from '../lib/store';

const PAGE = 6;

/** Op zondag: volgende week heeft nog geen foto */
function needsNextWeekPhoto(photos: Map<string, unknown>): boolean {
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
    <div className="grid gap-x-6 gap-y-5 lg:grid-cols-2 lg:items-start">
      {(!s.photos.has(thisWeek) || !s.photos.has(nextWeek)) && (
        <div className="grid gap-2 lg:col-span-full lg:auto-cols-fr lg:grid-flow-col lg:gap-x-6">
          {!s.photos.has(thisWeek) && <UploadButton weekStart={thisWeek} label="Foto van deze week toevoegen" />}
          {!s.photos.has(nextWeek) && <UploadButton weekStart={nextWeek} label="Foto voor volgende week toevoegen" highlight={needsNextWeekPhoto(s.photos)} />}
        </div>
      )}
      {weeks.slice(0, limit).map((w) => <PhotoCard key={w} weekStart={w} />)}
      {weeks.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE)} className="btn-secondary w-full py-3 lg:col-span-full">Meer foto's tonen</button>
      )}
    </div>
  );
}

/** Foto kiezen of een bestaande ophalen, en daarna bijsnijden en opslaan */
function useUpload(weekStart: string) {
  const { uploadPhoto, photoFile } = useStore();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<{ file: Blob; existing: boolean } | null>(null);
  const ref = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setDraft(null), []);
  const pick = (files: FileList | null) => {
    const file = files?.[0];
    if (file) setDraft({ file, existing: false });
    if (ref.current) ref.current.value = ''; // dezelfde foto nog eens kiezen moet kunnen
  };
  return {
    busy,
    open: () => ref.current?.click(),
    cropExisting: async (path: string) => {
      setBusy(true);
      const file = await photoFile(path);
      setBusy(false);
      if (file) setDraft({ file, existing: true });
    },
    ui: (
      <>
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files)} />
        {draft && (
          <PhotoCropper
            file={draft.file}
            title={`Week ${isoWeekNumber(weekStart)}`}
            onClose={close}
            // bestaande foto zonder uitsnede: er valt niets op te slaan
            onSave={async (crop) => (draft.existing && isFullCrop(crop)) || uploadPhoto(weekStart, draft.file, crop)}
          />
        )}
      </>
    ),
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
          <span className="block text-[0.9375rem] font-medium">{props.label}</span>
          <span className="block text-xs text-stone-500">Week {isoWeekNumber(props.weekStart)} · {weekLabel(props.weekStart)}</span>
        </span>
      </button>
      {upload.ui}
    </>
  );
}

function PhotoCard({ weekStart }: { weekStart: string }) {
  const { photos, photoUrl, markSeen } = useStore();
  const photo = photos.get(weekStart);
  const [url, setUrl] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const upload = useUpload(weekStart);
  const title = `Week ${isoWeekNumber(weekStart)}`;

  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (photo) void photoUrl(photo.path).then((u) => { if (alive) setUrl(u); });
    return () => { alive = false; };
  }, [photo, photoUrl]);

  // Pas bekeken als de foto echt in beeld staat. Komt de app terug van de achtergrond, dan laadt de
  // store de foto's opnieuw en loopt dit nog een keer.
  useEffect(() => {
    if (photo && url && loadedUrl === url && document.visibilityState === 'visible') markSeen('bord', Date.parse(photo.created_at));
  }, [photo, url, loadedUrl, markSeen]);

  return (
    <section>
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <h2 className="min-w-0 truncate text-[0.9375rem] font-semibold">
          {title} <span className="text-xs font-normal text-stone-500">{weekLabel(weekStart)}{weekStart === startOfWeek(today()) ? ' · deze week' : ''}</span>
        </h2>
        <div className="-my-1 flex shrink-0">
          {photo && (
            <button type="button" onClick={() => void upload.cropExisting(photo.path)} disabled={upload.busy} className="btn-icon text-accent-700 dark:text-accent-400" aria-label={`Foto van ${title} bijsnijden`} title="Bijsnijden">
              {upload.busy ? <Spinner /> : <IconCrop width={20} height={20} />}
            </button>
          )}
          <button type="button" onClick={upload.open} disabled={upload.busy} className="btn-icon text-accent-700 dark:text-accent-400" aria-label={`Foto van ${title} vervangen`} title="Vervangen">
            <IconCamera width={20} height={20} />
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!url}
        className="grid min-h-48 w-full place-items-center overflow-hidden rounded-2xl bg-stone-200 shadow-sm ring-1 ring-black/5 dark:bg-stone-800 dark:ring-white/10"
        aria-label={`Foto van ${title} openen`}
      >
        {url ? <img src={url} alt="" className="w-full" onLoad={() => setLoadedUrl(url)} /> : <Spinner />}
      </button>
      {upload.ui}
      {open && url && <PhotoViewer url={url} title={`Planbord ${title.toLowerCase()}`} onClose={() => setOpen(false)} />}
    </section>
  );
}
