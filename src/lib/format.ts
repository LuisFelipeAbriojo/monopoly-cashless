/**
 * Formato del dinero.
 *  - 'classic': montos en unidades → "$1,500"
 *  - 'km':      montos guardados en MILES → 600 = "600K", 2100 = "2.1M"
 * Se fija una vez por partida con setMoneyMode().
 */
export type MoneyMode = 'classic' | 'km';

let mode: MoneyMode = 'classic';

export function setMoneyMode(m: MoneyMode) {
  mode = m;
}

export function getMoneyMode(): MoneyMode {
  return mode;
}

/** Monto absoluto en K/M (entrada en miles). */
export function formatKM(abs: number): string {
  if (abs === 0) return '0';
  if (abs >= 1000) return (abs / 1000).toLocaleString('en-US', { maximumFractionDigits: 3 }) + 'M';
  return abs.toLocaleString('en-US') + 'K';
}

function absText(abs: number, m: MoneyMode = mode): string {
  return m === 'km' ? formatKM(abs) : '$' + abs.toLocaleString('en-US');
}

export function money(n: number, m: MoneyMode = mode): string {
  const s = absText(Math.abs(n), m);
  return n < 0 ? '-' + s : s;
}

export function signedMoney(n: number): string {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + absText(Math.abs(n));
}

/** Valores por defecto y botones rápidos según el formato. */
export const MODE_DEFAULTS: Record<
  MoneyMode,
  { starting: number; go: number; startingPresets: number[]; taxPresets: number[]; addChips: number[] }
> = {
  classic: { starting: 1500, go: 200, startingPresets: [1500, 2000, 2500], taxPresets: [200, 100, 75], addChips: [10, 50, 100, 500] },
  km: { starting: 15000, go: 2000, startingPresets: [15000, 20000, 25000], taxPresets: [2000, 1000], addChips: [10, 50, 100, 500, 1000] },
};

export function timeAgo(d: Date | null): string {
  if (!d) return 'ahora';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 10) return 'ahora';
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  return d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}
