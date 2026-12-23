/**
 * Houdt bij of het schermtoetsenbord open is. Zolang dat zo is staat `data-keyboard` op <html>
 * en geeft `--visible-bottom` de bovenrand van het toetsenbord. Zie .kb-hide en .kb-dock in index.css.
 */
export function watchKeyboard(): () => void {
  const vv = window.visualViewport;
  const root = document.documentElement;
  if (!vv) return () => {};
  let width = 0;
  let fullHeight = 0;
  const update = () => {
    if (vv.scale > 1.01) return; // handmatig ingezoomd: dan zegt de hoogte niets over het toetsenbord
    if (vv.width !== width) { width = vv.width; fullHeight = 0; } // gedraaid
    fullHeight = Math.max(fullHeight, vv.height);
    const typing = document.activeElement?.matches('input, textarea, [contenteditable]') ?? false;
    if (typing && fullHeight - vv.height > 150) {
      root.style.setProperty('--visible-bottom', `${vv.offsetTop + vv.height}px`);
      root.dataset.keyboard = '';
    } else {
      delete root.dataset.keyboard;
    }
  };
  update();
  vv.addEventListener('resize', update);
  vv.addEventListener('scroll', update);
  return () => {
    vv.removeEventListener('resize', update);
    vv.removeEventListener('scroll', update);
    delete root.dataset.keyboard;
  };
}

/**
 * Focus zonder dat iOS de pagina omhoog schuift. iOS doet dat als het veld achter het toetsenbord
 * zou vallen, dus staat het veld tijdens het focussen even boven het scherm.
 * Moet vanuit een aanraking worden aangeroepen, anders opent het toetsenbord niet.
 */
export function focusInPlace(el: HTMLElement) {
  const y = window.scrollY;
  el.style.transform = 'translateY(-2000px)';
  el.focus({ preventScroll: true });
  const back = () => { el.style.transform = ''; };
  requestAnimationFrame(back);
  window.setTimeout(back, 60); // vangnet als er even niet getekend wordt
  const restore = () => { if (window.scrollY !== y) window.scrollTo(0, y); };
  window.visualViewport?.addEventListener('resize', restore, { once: true });
  window.setTimeout(() => window.visualViewport?.removeEventListener('resize', restore), 1000);
}
