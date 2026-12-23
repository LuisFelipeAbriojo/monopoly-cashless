import { useState } from 'react';
import { formatKM, getMoneyMode, money, type MoneyMode } from '../lib/format';

const MAX = 9_999_999;

type Unit = 'K' | 'M';

/** Texto que se muestra en el campo para un valor (en modo km, valor en miles). */
function toText(v: number, mode: MoneyMode): { text: string; unit: Unit } {
  if (!v) return { text: '', unit: 'K' };
  if (mode === 'km' && v >= 1000) return { text: String(v / 1000), unit: 'M' };
  return { text: String(v), unit: 'K' };
}

function parse(text: string, unit: Unit, mode: MoneyMode): number {
  const n = Number(text.replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return 0;
  const v = mode === 'km' && unit === 'M' ? n * 1000 : n;
  return Math.min(Math.round(v), MAX);
}

/**
 * Campo de monto grande, con botones rápidos.
 * En modo K/M se escribe el número y se toca K o M (ej. 2.1 + M = 2.1M).
 */
export default function AmountInput({
  value,
  onChange,
  presets,
  addChips,
  mode = getMoneyMode(),
  size = 'lg',
}: {
  value: number;
  onChange: (n: number) => void;
  presets?: number[];
  addChips?: number[];
  mode?: MoneyMode;
  size?: 'md' | 'lg';
}) {
  const [{ text, unit }, setState] = useState(() => toText(value, mode));
  const km = mode === 'km';

  const setValue = (v: number) => {
    setState(toText(v, mode));
    onChange(v);
  };

  const onText = (raw: string) => {
    const clean = km ? raw.replace(/[^\d.,]/g, '').replace(/([.,].*)[.,]/, '$1').slice(0, 8) : raw.replace(/\D/g, '').slice(0, 7);
    setState({ text: clean, unit });
    onChange(parse(clean, unit, mode));
  };

  const onUnit = (u: Unit) => {
    setState({ text, unit: u });
    onChange(parse(text, u, mode));
  };

  const big = size === 'lg';
  return (
    <div>
      <div
        className={`flex items-center rounded-2xl bg-white px-4 ring-1 ring-stone-200 focus-within:ring-2 focus-within:ring-emerald-500 ${big ? 'h-20' : 'h-16'}`}
      >
        {!km && <span className={`font-black text-stone-400 ${big ? 'text-4xl' : 'text-3xl'}`}>$</span>}
        <input
          value={text}
          onChange={(e) => onText(e.target.value)}
          inputMode={km ? 'decimal' : 'numeric'}
          placeholder="0"
          className={`w-full min-w-0 border-0 bg-transparent px-2 font-black tabular-nums outline-none placeholder:text-stone-200 ${big ? 'text-5xl' : 'text-3xl'}`}
        />
        {km && (
          <div className="flex shrink-0 gap-1 rounded-xl bg-stone-100 p-1">
            {(['K', 'M'] as const).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnit(u)}
                className={`size-11 rounded-lg text-xl font-black ${unit === u ? 'bg-emerald-600 text-white' : 'text-stone-500'}`}
              >
                {u}
              </button>
            ))}
          </div>
        )}
        {!km && value > 0 && (
          <button type="button" onClick={() => setValue(0)} className="rounded-full px-3 py-1 text-stone-400 active:bg-stone-100" aria-label="Borrar">
            ⌫
          </button>
        )}
      </div>
      {km && (
        <p className="mt-1 h-5 px-1 text-sm font-semibold text-stone-500">
          {value > 0 ? `= ${formatKM(value)}` : ''}
          {value > 0 && (
            <button type="button" onClick={() => setValue(0)} className="ml-3 text-stone-400 underline">
              borrar
            </button>
          )}
        </p>
      )}
      {Boolean(presets?.length || addChips?.length) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {(presets ?? []).map((n) => (
            <button
              key={'=' + n}
              type="button"
              onClick={() => setValue(n)}
              className="rounded-full bg-amber-100 px-4 py-2 font-bold text-amber-900 active:bg-amber-200"
            >
              {money(n, mode)}
            </button>
          ))}
          {(addChips ?? []).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setValue(Math.min(value + n, MAX))}
              className="rounded-full bg-white px-4 py-2 font-semibold ring-1 ring-stone-200 active:bg-stone-100"
            >
              +{km ? formatKM(n) : n}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
