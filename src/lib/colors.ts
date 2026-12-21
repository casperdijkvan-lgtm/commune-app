export const PERSON_COLORS = [
  '#e76f51', '#2a9d8f', '#8e6cc0', '#3b82f6', '#d4a017',
  '#e05780', '#4c956c', '#f08c2e', '#5c677d', '#0ea5b7',
];

export const GUEST_COLOR = '#78716c';

/** Leesbare tekstkleur op een achtergrondkleur */
export function textOn(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.68 ? '#1c1917' : '#ffffff';
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
