const MIN = 0.82;
/** Groter past het eetrooster niet meer op een telefoon; verder vergroten kan met knijpen */
const MAX = 1.6;

/**
 * Laat de app de tekstgrootte uit de iOS-instellingen volgen. Safari geeft die alleen door via het
 * lettertype -apple-system-body (standaard 17px). Alle tekst is in rem en groeit dus mee; witruimte en knoppen zijn in px.
 * Andere browsers passen hun eigen tekstgrootte al toe op rem.
 */
export function followSystemTextSize() {
  if (!CSS.supports('-webkit-touch-callout', 'none')) return; // alleen iOS en iPadOS
  const apply = () => {
    const probe = document.createElement('span');
    probe.style.font = '-apple-system-body';
    document.body.append(probe);
    const size = parseFloat(getComputedStyle(probe).fontSize);
    probe.remove();
    const scale = Math.min(MAX, Math.max(MIN, size / 17));
    document.documentElement.style.fontSize = scale === 1 ? '' : `${scale * 100}%`;
  };
  apply();
  // de instelling kan zijn veranderd terwijl de app op de achtergrond stond
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') apply(); });
}
