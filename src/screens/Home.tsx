import { useState } from 'react';
import ProfileForm from '../components/ProfileForm';
import { Button, Label } from '../components/ui';
import { createGame, joinGame } from '../lib/api';
import { COLORS, normalizeCode, STORAGE_PROFILE, TOKENS } from '../lib/constants';
import AmountInput from '../components/AmountInput';
import { MODE_DEFAULTS, type MoneyMode } from '../lib/format';
import type { Profile } from '../lib/types';

function loadProfile(): Profile {
  try {
    const p = JSON.parse(localStorage.getItem(STORAGE_PROFILE) ?? '');
    if (p?.name !== undefined && p.token && p.color) return p;
  } catch {
    /* sin perfil guardado */
  }
  return {
    name: '',
    token: TOKENS[Math.floor(Math.random() * TOKENS.length)],
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
  };
}

const saveProfile = (p: Profile) => localStorage.setItem(STORAGE_PROFILE, JSON.stringify(p));

type Mode = 'menu' | 'join' | 'create';

export default function Home({ uid, onEnter }: { uid: string; onEnter: (code: string) => void }) {
  const [mode, setMode] = useState<Mode>(() => (new URLSearchParams(location.search).get('c') ? 'join' : 'menu'));
  const [code, setCode] = useState(() => normalizeCode(new URLSearchParams(location.search).get('c') ?? ''));
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [currency, setCurrency] = useState<MoneyMode>('classic');
  const [startingBalance, setStartingBalance] = useState(MODE_DEFAULTS.classic.starting);
  const [goAmount, setGoAmount] = useState(MODE_DEFAULTS.classic.go);
  const changeCurrency = (m: MoneyMode) => {
    setCurrency(m);
    setStartingBalance(MODE_DEFAULTS[m].starting);
    setGoAmount(MODE_DEFAULTS[m].go);
  };
  const [bankerPlays, setBankerPlays] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanProfile = { ...profile, name: profile.name.trim() };
  const balanceOk =
    Number.isInteger(startingBalance) && startingBalance >= 0 && startingBalance <= 1_000_000 &&
    Number.isInteger(goAmount) && goAmount > 0 && goAmount <= 1_000_000;

  async function run(fn: () => Promise<string>) {
    setBusy(true);
    setError(null);
    try {
      const c = await fn();
      history.replaceState(null, '', location.pathname);
      onEnter(c);
    } catch (e) {
      console.error(e);
      const msg = (e as Error).message;
      setError(msg.includes('permission') ? 'No tienes permiso para hacer eso.' : msg);
    } finally {
      setBusy(false);
    }
  }

  const doJoin = () =>
    run(async () => {
      saveProfile(cleanProfile);
      await joinGame(code, uid, cleanProfile);
      return code;
    });

  const doCreate = () =>
    run(async () => {
      if (bankerPlays) saveProfile(cleanProfile);
      return createGame(uid, { startingBalance, currency, goAmount }, bankerPlays ? cleanProfile : null);
    });

  if (mode === 'menu') {
    return (
      <main className="mx-auto flex min-h-dvh max-w-lg flex-col px-5 pt-[max(2rem,env(safe-area-inset-top))] pb-8">
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="mb-5 flex size-24 items-center justify-center rounded-[2rem] bg-emerald-600 text-6xl font-black text-white shadow-lg shadow-emerald-600/30">
            $
          </div>
          <h1 className="text-4xl font-black tracking-tight text-stone-900">Banco Monopoly</h1>
          <p className="mt-2 max-w-xs text-stone-500">Olvídate de los billetes. El banquero lleva las cuentas y todos las ven en su celular.</p>
        </div>
        <div className="space-y-3">
          <Button className="w-full" onClick={() => setMode('join')}>
            Unirme a una partida
          </Button>
          <Button variant="secondary" className="w-full" onClick={() => setMode('create')}>
            🏦 Crear partida (ser banquero)
          </Button>
        </div>
      </main>
    );
  }

  const canJoin = code.length === 4 && cleanProfile.name.length > 0;
  const canCreate = balanceOk && (!bankerPlays || cleanProfile.name.length > 0);

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-8">
      <button onClick={() => setMode('menu')} className="-ml-2 mb-2 rounded-xl px-2 py-2 text-stone-500 active:bg-stone-200">
        ← Volver
      </button>
      <h1 className="mb-6 text-3xl font-black text-stone-900">{mode === 'join' ? 'Unirme' : 'Nueva partida'}</h1>

      <div className="space-y-6">
        {mode === 'join' && (
          <div>
            <Label>Código de la partida</Label>
            <input
              value={code}
              onChange={(e) => setCode(normalizeCode(e.target.value))}
              placeholder="MX7K"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              inputMode="text"
              className="h-20 w-full rounded-2xl border-0 bg-white text-center font-mono text-5xl font-black tracking-[0.4em] uppercase ring-1 ring-stone-200 outline-none placeholder:text-stone-200 focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        )}

        {mode === 'create' && (
          <>
            <div>
              <Label>Formato del dinero</Label>
              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-200 p-1">
                {(
                  [
                    ['classic', 'Clásico', '$1,500 · $200'],
                    ['km', 'Millones', '2.1M · 600K'],
                  ] as const
                ).map(([m, title, sample]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => changeCurrency(m)}
                    className={`min-h-16 rounded-xl px-2 py-2 ${currency === m ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'}`}
                  >
                    <span className="block font-bold">{title}</span>
                    <span className="text-sm opacity-70">{sample}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label>Saldo inicial de cada jugador</Label>
              <AmountInput
                key={'s' + currency}
                mode={currency}
                size="md"
                value={startingBalance}
                onChange={setStartingBalance}
                presets={MODE_DEFAULTS[currency].startingPresets}
              />
            </div>
            <div>
              <Label>Se cobra al pasar por Salida</Label>
              <AmountInput key={'g' + currency} mode={currency} size="md" value={goAmount} onChange={setGoAmount} />
            </div>
            <label className="flex items-center justify-between gap-4 rounded-2xl bg-white p-4 ring-1 ring-stone-200">
              <span>
                <span className="block font-semibold text-stone-800">Yo también juego</span>
                <span className="text-sm text-stone-500">El banquero tendrá su propio saldo</span>
              </span>
              <input
                type="checkbox"
                checked={bankerPlays}
                onChange={(e) => setBankerPlays(e.target.checked)}
                className="size-7 accent-emerald-600"
              />
            </label>
          </>
        )}

        {(mode === 'join' || bankerPlays) && <ProfileForm value={profile} onChange={setProfile} />}

        {error && <p className="rounded-2xl bg-red-50 p-4 font-medium text-red-700">{error}</p>}

        <Button
          className="w-full"
          disabled={busy || (mode === 'join' ? !canJoin : !canCreate)}
          onClick={mode === 'join' ? doJoin : doCreate}
        >
          {busy ? 'Un momento…' : mode === 'join' ? 'Entrar a la partida' : 'Crear partida'}
        </Button>
      </div>
    </main>
  );
}
