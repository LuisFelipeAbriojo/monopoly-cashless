import { useEffect, useState } from 'react';
import { collection, doc, limit, onSnapshot, orderBy, query, type Timestamp } from 'firebase/firestore';
import { getFb } from './firebase';
import type { Game, Player, Tx } from './types';

const toDate = (t: Timestamp | null | undefined) => (t ? t.toDate() : null);
const OPTS = { serverTimestamps: 'estimate' } as const;

export interface GameState {
  game: Game | null;
  players: Player[];
  txs: Tx[];
  loading: boolean;
  notFound: boolean;
  error: string | null;
  /** false si la app está mostrando datos guardados porque perdió la conexión. */
  online: boolean;
}

/** Suscripción en tiempo real a la partida, sus jugadores y su historial. */
export function useGame(code: string): GameState {
  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [txs, setTxs] = useState<Tx[]>([]);
  const [loaded, setLoaded] = useState({ game: false, players: false, txs: false });
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [netOnline, setNetOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const on = () => setNetOnline(true);
    const off = () => setNetOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  useEffect(() => {
    let unsubs: (() => void)[] = [];
    let cancelled = false;
    const onErr = (e: Error) => setError(e.message);
    getFb().then(({ db }) => {
      if (cancelled) return;
      unsubs = [
        onSnapshot(
          doc(db, 'games', code),
          { includeMetadataChanges: true },
          (s) => {
            setFromCache(s.metadata.fromCache);
            if (s.metadata.fromCache && !s.exists()) return; // sin conexión: aún no sabemos si existe
            if (!s.exists()) {
              setNotFound(true);
              return;
            }
            const d = s.data(OPTS);
            setGame({
              code,
              bankerUid: d.bankerUid,
              startingBalance: d.startingBalance,
              currency: d.currency === 'km' ? 'km' : 'classic',
              goAmount: typeof d.goAmount === 'number' ? d.goAmount : d.currency === 'km' ? 2000 : 200,
              status: d.status,
              createdAt: toDate(d.createdAt),
            });
            setLoaded((l) => ({ ...l, game: true }));
          },
          onErr,
        ),
        onSnapshot(
          query(collection(db, 'games', code, 'players'), orderBy('joinedAt')),
          (s) => {
            setPlayers(
              s.docs.map((p) => {
                const d = p.data(OPTS);
                return {
                  uid: p.id,
                  name: d.name,
                  token: d.token,
                  color: d.color,
                  balance: d.balance,
                  joinedAt: toDate(d.joinedAt),
                };
              }),
            );
            setLoaded((l) => ({ ...l, players: true }));
          },
          onErr,
        ),
        onSnapshot(
          query(collection(db, 'games', code, 'transactions'), orderBy('createdAt', 'desc'), limit(200)),
          (s) => {
            setTxs(
              s.docs.map((t) => {
                const d = t.data(OPTS);
                return {
                  id: t.id,
                  type: d.type,
                  from: d.from,
                  to: d.to,
                  amount: d.amount,
                  note: d.note ?? '',
                  createdAt: toDate(d.createdAt),
                  createdBy: d.createdBy,
                  undone: !!d.undone,
                };
              }),
            );
            setLoaded((l) => ({ ...l, txs: true }));
          },
          onErr,
        ),
      ];
    }, onErr);
    return () => {
      cancelled = true;
      unsubs.forEach((u) => u());
    };
  }, [code]);

  return {
    game,
    players,
    txs,
    loading: !(loaded.game && loaded.players && loaded.txs) && !notFound,
    notFound,
    error,
    online: netOnline && !fromCache,
  };
}
