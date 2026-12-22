import { COLORS, TOKENS } from '../lib/constants';
import type { Profile } from '../lib/types';
import { Label, Token } from './ui';

export default function ProfileForm({
  value,
  onChange,
  takenTokens = [],
}: {
  value: Profile;
  onChange: (p: Profile) => void;
  takenTokens?: string[];
}) {
  return (
    <div className="space-y-5">
      <div>
        <Label>Tu nombre</Label>
        <input
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value.slice(0, 20) })}
          placeholder="Ej. Sofía"
          autoComplete="nickname"
          className="h-14 w-full rounded-2xl border-0 bg-white px-4 text-lg ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
        />
      </div>
      <div>
        <Label>Ficha</Label>
        <div className="grid grid-cols-6 gap-2">
          {TOKENS.map((t) => {
            const taken = takenTokens.includes(t) && t !== value.token;
            return (
              <button
                key={t}
                type="button"
                disabled={taken}
                onClick={() => onChange({ ...value, token: t })}
                className={`flex aspect-square items-center justify-center rounded-2xl text-2xl transition ${
                  value.token === t ? 'bg-emerald-100 ring-2 ring-emerald-600' : 'bg-white ring-1 ring-stone-200'
                } ${taken ? 'opacity-25' : ''}`}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <Label>Color</Label>
        <div className="flex flex-wrap gap-3">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onChange({ ...value, color: c })}
              aria-label={`Color ${c}`}
              className={`size-11 rounded-full transition ${value.color === c ? 'scale-110 ring-4 ring-stone-800 ring-offset-2' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
      <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
        <Token token={value.token} color={value.color} />
        <span className="text-lg font-semibold text-stone-800">{value.name.trim() || 'Tu nombre'}</span>
      </div>
    </div>
  );
}
