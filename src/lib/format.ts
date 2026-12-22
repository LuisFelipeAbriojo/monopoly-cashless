export function money(n: number): string {
  const s = '$' + Math.abs(n).toLocaleString('en-US');
  return n < 0 ? '-' + s : s;
}

export function signedMoney(n: number): string {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US');
}

export function timeAgo(d: Date | null): string {
  if (!d) return 'ahora';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 10) return 'ahora';
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  return d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
}
