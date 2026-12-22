import { useEffect, useRef, useState } from 'react';
import { money, signedMoney } from '../lib/format';
import type { Player } from '../lib/types';
import { Token } from './ui';

/** Detecta cambios de saldo para animarlos (destello + burbuja "+$200"). */
function useChange(balance: number) {
  const prev = useRef(balance);
  const [change, setChange] = useState<{ delta: number; key: number } | null>(null);
  useEffect(() => {
    if (balance !== prev.current) {
      const delta = balance - prev.current;
      prev.current = balance;
      setChange({ delta, key: Date.now() });
      if (navigator.vibrate) navigator.vibrate(delta > 0 ? 30 : [20, 40, 20]);
    }
  }, [balance]);
  return change;
}

export function BalanceHero({ player, isBanker }: { player: Player; isBanker: boolean }) {
  const change = useChange(player.balance);
  const neg = player.balance < 0;
  return (
    <section
      className={`relative overflow-hidden rounded-3xl p-5 text-white shadow-lg ${neg ? 'bg-red-600 shadow-red-600/30' : 'bg-emerald-700 shadow-emerald-700/30'}`}
    >
      <div className="flex items-center gap-3">
        <Token token={player.token} color={player.color} />
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{player.name}</p>
          <p className="text-sm text-white/70">{isBanker ? 'Banquero · tu saldo' : 'Tu saldo'}</p>
        </div>
      </div>
      <p key={change?.key} className={`mt-3 text-6xl font-black tracking-tight tabular-nums ${change ? 'animate-pop' : ''}`}>
        {money(player.balance)}
      </p>
      {neg && <p className="mt-1 font-semibold">⚠️ Estás en números rojos</p>}
      {change && (
        <span
          key={'d' + change.key}
          className={`absolute top-5 right-5 rounded-full px-3 py-1 text-lg font-black animate-float-up ${
            change.delta > 0 ? 'bg-white text-emerald-700' : 'bg-white text-red-600'
          }`}
        >
          {signedMoney(change.delta)}
        </span>
      )}
    </section>
  );
}

export function PlayerRow({
  player,
  isBanker,
  isMe,
  onClick,
}: {
  player: Player;
  isBanker: boolean;
  isMe: boolean;
  onClick?: () => void;
}) {
  const change = useChange(player.balance);
  const neg = player.balance < 0;
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      onClick={onClick}
      className={`relative flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ${
        neg ? 'ring-2 ring-red-400' : 'ring-stone-200'
      } ${onClick ? 'active:bg-stone-100' : ''}`}
    >
      {change && (
        <span
          key={change.key}
          className={`pointer-events-none absolute inset-0 rounded-2xl ${change.delta > 0 ? 'animate-flash-up' : 'animate-flash-down'}`}
        />
      )}
      <Token token={player.token} color={player.color} />
      <div className="relative min-w-0 flex-1">
        <p className="truncate font-semibold text-stone-900">
          {player.name}
          {isMe && <span className="ml-1 text-sm font-normal text-stone-400">(tú)</span>}
        </p>
        {isBanker && <p className="text-xs font-semibold text-amber-600">🏦 Banquero</p>}
        {neg && <p className="text-xs font-semibold text-red-600">⚠️ Saldo negativo</p>}
      </div>
      <div className="relative text-right">
        <p className={`text-2xl font-black tabular-nums ${neg ? 'text-red-600' : 'text-stone-900'}`}>{money(player.balance)}</p>
        {change && (
          <p
            key={'d' + change.key}
            className={`absolute right-0 -top-4 text-sm font-bold animate-float-up ${change.delta > 0 ? 'text-emerald-600' : 'text-red-600'}`}
          >
            {signedMoney(change.delta)}
          </p>
        )}
      </div>
      {onClick && <span className="relative text-xl text-stone-300">›</span>}
    </Comp>
  );
}
