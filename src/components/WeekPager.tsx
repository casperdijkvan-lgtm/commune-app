import { useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { addDays, isoWeekNumber, startOfWeek, today, weekLabel } from '../lib/dates';
import { IconLeft, IconRight } from './Icons';

export function useWeek() {
  const [weekStart, setWeekStart] = useState(() => startOfWeek(today()));
  const [direction, setDirection] = useState<'next' | 'prev' | null>(null);
  const goTo = (w: string) => {
    if (w === weekStart) return;
    setDirection(w > weekStart ? 'next' : 'prev');
    setWeekStart(w);
  };
  return { weekStart, direction, goTo };
}

/** Weeknavigatie met pijltjes en vegen; naar links = volgende week, naar rechts = vorige week. */
export function WeekPager(props: { week: ReturnType<typeof useWeek>; action?: ReactNode; children: ReactNode }) {
  const { weekStart, direction, goTo } = props.week;
  const thisWeek = startOfWeek(today());
  const touch = useRef<{ x: number; y: number } | null>(null);
  const shift = (n: 1 | -1) => goTo(addDays(weekStart, 7 * n));

  const onTouchStart = (e: TouchEvent) => {
    const p = e.touches[0];
    const inDialog = (e.target as Element).closest('[role="dialog"]');
    // De schermranden zijn van iOS zelf (terug/vooruit)
    const atEdge = p.clientX < 20 || p.clientX > window.innerWidth - 20;
    touch.current = e.touches.length > 1 || inDialog || atEdge ? null : { x: p.clientX, y: p.clientY };
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    e.preventDefault(); // geen tik op wat er onder je vinger staat
    shift(dx < 0 ? 1 : -1);
  };

  return (
    <div
      className="flex flex-1 touch-pan-y touch-pinch-zoom flex-col gap-3"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onTouchCancel={() => { touch.current = null; }}
    >
      <div className="-ml-2 flex flex-wrap items-center justify-end gap-1">
        <button className="btn-icon size-9" onClick={() => shift(-1)} aria-label="Vorige week"><IconLeft /></button>
        <button
          type="button"
          onClick={() => goTo(thisWeek)}
          disabled={weekStart === thisWeek}
          className="min-w-0 flex-[1_1_6rem] text-center leading-tight"
          aria-label={weekStart === thisWeek ? undefined : 'Naar deze week'}
        >
          <div className="text-[0.9375rem] font-semibold">Week {isoWeekNumber(weekStart)}</div>
          <div className="text-xs text-stone-500">
            {weekLabel(weekStart)}
            {weekStart !== thisWeek && <span className="font-medium text-accent-700 dark:text-accent-400"> · naar nu</span>}
          </div>
        </button>
        <button className="btn-icon size-9" onClick={() => shift(1)} aria-label="Volgende week"><IconRight /></button>
        {props.action}
      </div>
      <div
        key={weekStart}
        className={`motion-reduce:animate-none ${direction === 'next' ? 'animate-week-next' : direction === 'prev' ? 'animate-week-prev' : ''}`}
      >
        {props.children}
      </div>
    </div>
  );
}
