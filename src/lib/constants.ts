// Alfabeto sin caracteres confusos: sin O/0 ni I/1.
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomCode(): string {
  const buf = new Uint32Array(4);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => CODE_ALPHABET[n % CODE_ALPHABET.length]).join('');
}

export function normalizeCode(raw: string): string {
  return raw
    .toUpperCase()
    .split('')
    .filter((c) => CODE_ALPHABET.includes(c))
    .join('')
    .slice(0, 4);
}

export const TOKENS = ['🎩', '🚗', '🐕', '🚢', '👢', '🐈', '🦖', '🦆', '🛞', '🎸', '🚀', '🦄'];

export const COLORS = [
  '#ef4444', // rojo
  '#f97316', // naranja
  '#eab308', // amarillo
  '#22c55e', // verde
  '#06b6d4', // cian
  '#3b82f6', // azul
  '#8b5cf6', // morado
  '#ec4899', // rosa
];

export const STORAGE_CODE = 'monopoly.code';
export const STORAGE_PROFILE = 'monopoly.profile';
