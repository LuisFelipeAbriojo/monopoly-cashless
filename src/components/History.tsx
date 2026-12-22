import { money, timeAgo } from '../lib/format';
import { BANK, type Player, type Tx, type TxType } from '../lib/types';

export const TX_META: Record<TxType, { icon: string; label: string }> = {
  salida: { icon: '🏁', label: 'Pasó por Salida' },
  cobrar: { icon: '💰', label: 'Cobro del banco' },
  pagar: { icon: '🏦', label: 'Pago al banco' },
  impuesto: { icon: '🧾', label: 'Impuesto' },
  transferencia: { icon: '🏠', label: 'Transferencia' },
  libre: { icon: '✏️', label: 'Movimiento' },
};

export function nameOf(players: Player[], uid: string): string {
  if (uid === BANK) return 'Banco';
  return players.find((p) => p.uid === uid)?.name ?? 'Jugador';
}

export function describeTx(tx: Pick<Tx, 'from' | 'to' | 'amount'>, players: Player[]): string {
  const from = nameOf(players, tx.from);
  const to = nameOf(players, tx.to);
  if (tx.from === BANK) return `${to} recibe ${money(tx.amount)} del banco`;
  if (tx.to === BANK) return `${from} paga ${money(tx.amount)} al banco`;
  return `${from} paga ${money(tx.amount)} a ${to}`;
}

export default function History({ txs, players, myUid }: { txs: Tx[]; players: Player[]; myUid: string }) {
  if (txs.length === 0) {
    return <p className="rounded-2xl bg-white p-6 text-center text-stone-400 ring-1 ring-stone-200">Aún no hay movimientos.</p>;
  }
  return (
    <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
      {txs.map((tx, i) => {
        const meta = TX_META[tx.type] ?? TX_META.libre;
        const mine = tx.to === myUid ? 1 : tx.from === myUid ? -1 : 0;
        return (
          <li
            key={tx.id}
            className={`flex items-start gap-3 p-3 ${i === 0 && !tx.undone ? 'animate-flash-up' : ''} ${tx.undone ? 'opacity-45' : ''}`}
          >
            <span className="mt-0.5 text-2xl">{meta.icon}</span>
            <div className="min-w-0 flex-1">
              <p className={`font-semibold text-stone-800 ${tx.undone ? 'line-through' : ''}`}>{describeTx(tx, players)}</p>
              <p className="text-sm text-stone-500">
                {meta.label}
                {tx.note && ` · ${tx.note}`} · {timeAgo(tx.createdAt)}
                {tx.undone && <span className="font-semibold text-amber-600"> · Deshecho</span>}
              </p>
            </div>
            {mine !== 0 && !tx.undone && (
              <span className={`font-black tabular-nums ${mine > 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {mine > 0 ? '+' : '−'}
                {money(tx.amount)}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
