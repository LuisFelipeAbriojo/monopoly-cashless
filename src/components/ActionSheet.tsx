import { useState } from 'react';
import { getMoneyMode, MODE_DEFAULTS, money } from '../lib/format';
import AmountInput from './AmountInput';
import { BANK, type Movement, type Player, type TxType } from '../lib/types';
import { describeTx, TX_META } from './History';
import { Button, Label, Sheet, Token } from './ui';

export type ActionKind = TxType;

export const ACTIONS: { kind: ActionKind; title: string; hint: string; color: string }[] = [
  { kind: 'salida', title: 'Pasó por Salida', hint: '', color: 'bg-emerald-600 text-white' },
  { kind: 'transferencia', title: 'Alquiler / Transferir', hint: 'Jugador → jugador', color: 'bg-sky-600 text-white' },
  { kind: 'cobrar', title: 'Cobrar del banco', hint: 'Banco → jugador', color: 'bg-white text-stone-800 ring-1 ring-stone-200' },
  { kind: 'pagar', title: 'Pagar al banco', hint: 'Jugador → banco', color: 'bg-white text-stone-800 ring-1 ring-stone-200' },
  { kind: 'impuesto', title: 'Impuesto', hint: 'Jugador → banco', color: 'bg-white text-stone-800 ring-1 ring-stone-200' },
  { kind: 'libre', title: 'Monto libre', hint: 'Con nota', color: 'bg-white text-stone-800 ring-1 ring-stone-200' },
];


function PlayerPicker({
  players,
  value,
  onChange,
  exclude,
}: {
  players: Player[];
  value: string | null;
  onChange: (uid: string) => void;
  exclude?: string | null;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {players
        .filter((p) => p.uid !== exclude)
        .map((p) => (
          <button
            key={p.uid}
            onClick={() => onChange(p.uid)}
            className={`flex min-h-14 items-center gap-2 rounded-2xl p-2 text-left transition ${
              value === p.uid ? 'bg-emerald-50 ring-2 ring-emerald-600' : 'bg-white ring-1 ring-stone-200'
            }`}
          >
            <Token token={p.token} color={p.color} size="sm" />
            <span className="min-w-0">
              <span className="block truncate font-semibold">{p.name}</span>
              <span className={`text-xs tabular-nums ${p.balance < 0 ? 'text-red-600' : 'text-stone-500'}`}>{money(p.balance)}</span>
            </span>
          </button>
        ))}
    </div>
  );
}

export default function ActionSheet({
  kind: initialKind,
  initialPlayer,
  players,
  goAmount,
  onClose,
  onSubmit,
}: {
  kind: ActionKind | null;
  initialPlayer: string | null;
  players: Player[];
  goAmount: number;
  onClose: () => void;
  onSubmit: (m: Movement) => Promise<void>;
}) {
  const [kind, setKind] = useState<ActionKind | null>(initialKind);
  const [player, setPlayer] = useState<string | null>(initialPlayer);
  const [toPlayer, setToPlayer] = useState<string | null>(null);
  const [amount, setAmount] = useState(0);
  const [direction, setDirection] = useState<'in' | 'out'>('in');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const subject = players.find((p) => p.uid === player);

  // Paso 0: elegir acción (cuando se tocó un jugador directamente).
  if (!kind) {
    return (
      <Sheet title={subject ? `${subject.token} ${subject.name}` : 'Movimiento'} onClose={onClose}>
        <div className="grid grid-cols-2 gap-3">
          {ACTIONS.map((a) => (
            <button
              key={a.kind}
              onClick={() => {
                setKind(a.kind);
                if (a.kind === 'impuesto') setNote('Impuesto');
                if (a.kind === 'transferencia') setNote('Alquiler');
              }}
              className={`flex min-h-24 flex-col items-start justify-between rounded-2xl p-3 text-left ${a.color}`}
            >
              <span className="text-2xl">{TX_META[a.kind].icon}</span>
              <span className="font-bold leading-tight">{a.title}</span>
            </button>
          ))}
        </div>
      </Sheet>
    );
  }

  const meta = ACTIONS.find((a) => a.kind === kind)!;
  const effectiveAmount = kind === 'salida' ? goAmount : amount;
  const defaults = MODE_DEFAULTS[getMoneyMode()];
  const defaultNote = kind === 'transferencia' && !note ? 'Alquiler' : kind === 'impuesto' && !note ? 'Impuesto' : note;

  let movement: Movement | null = null;
  if (player && effectiveAmount > 0) {
    switch (kind) {
      case 'salida':
      case 'cobrar':
        movement = { type: kind, from: BANK, to: player, amount: effectiveAmount, note };
        break;
      case 'pagar':
      case 'impuesto':
        movement = { type: kind, from: player, to: BANK, amount: effectiveAmount, note: defaultNote };
        break;
      case 'transferencia':
        if (toPlayer && toPlayer !== player)
          movement = { type: kind, from: player, to: toPlayer, amount: effectiveAmount, note: defaultNote };
        break;
      case 'libre':
        movement =
          direction === 'in'
            ? { type: kind, from: BANK, to: player, amount: effectiveAmount, note }
            : { type: kind, from: player, to: BANK, amount: effectiveAmount, note };
        break;
    }
  }

  async function confirm() {
    if (!movement) return;
    setBusy(true);
    try {
      await onSubmit(movement);
      onClose();
    } catch {
      setBusy(false);
      setConfirming(false);
    }
  }

  // Paso final: confirmación con vista previa de los saldos resultantes.
  if (confirming && movement) {
    const affected = players
      .filter((p) => p.uid === movement!.from || p.uid === movement!.to)
      .map((p) => ({ p, after: p.balance + (p.uid === movement!.to ? movement!.amount : -movement!.amount) }));
    return (
      <Sheet title="¿Confirmar movimiento?" onClose={onClose}>
        <div className="mb-4 rounded-2xl bg-white p-4 text-center ring-1 ring-stone-200">
          <p className="text-4xl">{TX_META[kind].icon}</p>
          <p className="mt-2 text-xl font-bold text-stone-900">{describeTx(movement, players)}</p>
          {movement.note && <p className="mt-1 text-stone-500">“{movement.note}”</p>}
        </div>
        <div className="mb-5 space-y-2">
          {affected.map(({ p, after }) => (
            <div key={p.uid} className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
              <Token token={p.token} color={p.color} size="sm" />
              <span className="flex-1 font-semibold">{p.name}</span>
              <span className="text-stone-400 tabular-nums">{money(p.balance)}</span>
              <span className="text-stone-400">→</span>
              <span className={`font-black tabular-nums ${after < 0 ? 'text-red-600' : 'text-stone-900'}`}>{money(after)}</span>
            </div>
          ))}
          {affected.some((a) => a.after < 0) && (
            <p className="rounded-2xl bg-red-50 p-3 font-semibold text-red-700">
              ⚠️ {affected.filter((a) => a.after < 0).map((a) => a.p.name).join(' y ')} quedará en negativo.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setConfirming(false)} disabled={busy}>
            Corregir
          </Button>
          <Button onClick={confirm} disabled={busy}>
            {busy ? '…' : 'Confirmar'}
          </Button>
        </div>
      </Sheet>
    );
  }

  // Paso 1: formulario de la acción.
  return (
    <Sheet title={`${TX_META[kind].icon} ${meta.title}`} onClose={onClose}>
      <div className="space-y-5">
        <div>
          <Label>{kind === 'transferencia' ? 'Paga' : kind === 'pagar' || kind === 'impuesto' ? '¿Quién paga?' : 'Jugador'}</Label>
          <PlayerPicker players={players} value={player} onChange={setPlayer} />
        </div>

        {kind === 'transferencia' && (
          <div>
            <Label>Recibe</Label>
            <PlayerPicker players={players} value={toPlayer} onChange={setToPlayer} exclude={player} />
          </div>
        )}

        {kind === 'libre' && (
          <div className="grid grid-cols-2 gap-2 rounded-2xl bg-stone-200 p-1">
            {(['in', 'out'] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDirection(d)}
                className={`min-h-12 rounded-xl font-bold ${direction === d ? (d === 'in' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white') : 'text-stone-600'}`}
              >
                {d === 'in' ? '＋ Recibe del banco' : '－ Paga al banco'}
              </button>
            ))}
          </div>
        )}

        {kind === 'salida' ? (
          <p className="rounded-2xl bg-emerald-50 p-4 text-center text-3xl font-black text-emerald-700">+{money(goAmount)}</p>
        ) : (
          <div>
            <Label>Monto</Label>
            <AmountInput
              value={amount}
              onChange={setAmount}
              presets={kind === 'impuesto' ? defaults.taxPresets : undefined}
              addChips={defaults.addChips}
            />
          </div>
        )}

        {kind !== 'salida' && (
          <div>
            <Label>Nota {kind === 'libre' ? '' : '(opcional)'}</Label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 80))}
              placeholder={kind === 'libre' ? 'Ej. Carta de Arca Comunal' : kind === 'transferencia' ? 'Alquiler' : ''}
              className="h-14 w-full rounded-2xl border-0 bg-white px-4 ring-1 ring-stone-200 outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        )}

        <Button className="w-full" disabled={!movement} onClick={() => setConfirming(true)}>
          Revisar{movement ? ` · ${money(movement.amount)}` : ''}
        </Button>
      </div>
    </Sheet>
  );
}
