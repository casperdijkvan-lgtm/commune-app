const BUNDLE = /assets\/index-[^"']+\.js/;

/**
 * Een app op het iPhone-beginscherm blijft soms dagen in het geheugen staan.
 * Kijk daarom bij terugkeren of er een nieuwe versie is en ververs dan.
 */
export function reloadOnNewVersion() {
  const current = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src.match(BUNDLE)?.[0];
  if (!current) return; // lokaal ontwikkelen
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    try {
      const res = await fetch(location.pathname, { cache: 'no-store' });
      const latest = res.ok ? (await res.text()).match(BUNDLE)?.[0] : undefined;
      if (!latest || latest === current) return;
      // Eén poging per versie, zodat een oude cache geen herlaadlus geeft
      if (sessionStorage.getItem('reloaded-for') === latest) return;
      // Niet verversen terwijl iemand iets aan het typen is
      const el = document.activeElement;
      if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && el.value) return;
      sessionStorage.setItem('reloaded-for', latest);
      location.reload();
    } catch { /* offline: volgende keer opnieuw */ }
  });
}
