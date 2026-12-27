import { useLayoutEffect, type RefObject } from 'react';

/** Ruimte tussen het langste label en de rand van zijn knop */
const PADDING = 6;

/**
 * De knoppen in de tabbalk zijn even breed; de letters krijgen de grootste maat waarbij het langste label
 * in zijn knop past. Gemeten op het toestel zelf, want lettertypes vallen niet overal even breed uit.
 */
export function useTabFit(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const nav = ref.current!;
    const fit = () => {
      nav.style.removeProperty('--tab-font');
      if (window.matchMedia('(min-width: 48rem)').matches) return; // zijbalk: ruimte genoeg
      const labels = [...nav.querySelectorAll<HTMLElement>('[data-tab-label]')];
      // twee keer: kleine letters zijn naar verhouding iets breder
      for (let i = 0; i < 2; i++) {
        let scale = 1;
        for (const label of labels) {
          const tab = label.parentElement!;
          const icon = label.previousElementSibling as HTMLElement;
          const style = getComputedStyle(tab);
          const beside = style.flexDirection === 'row' ? icon.offsetWidth + parseFloat(style.columnGap) : 0;
          scale = Math.min(scale, (tab.clientWidth - 2 * PADDING - beside) / label.getBoundingClientRect().width);
        }
        if (scale >= 1) return;
        const size = parseFloat(getComputedStyle(labels[0]).fontSize);
        nav.style.setProperty('--tab-font', `${Math.floor(size * scale * 20) / 20}px`);
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [ref]);
}
