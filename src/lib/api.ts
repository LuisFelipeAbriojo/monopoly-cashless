import {
  collection,
  doc,
  getDoc,
  increment,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { getFb } from './firebase';
import { randomCode } from './constants';
import { BANK, type Movement, type Profile, type Tx } from './types';

const gameRef = async (code: string) => doc((await getFb()).db, 'games', code);
const playerRef = async (code: string, uid: string) => doc((await getFb()).db, 'games', code, 'players', uid);

/** Crea una partida nueva. Si `bankerPlays`, el banquero también queda como jugador. */
export async function createGame(
  uid: string,
  settings: { startingBalance: number; currency: 'classic' | 'km'; goAmount: number },
  bankerProfile: Profile | null,
): Promise<string> {
  const { startingBalance, currency, goAmount } = settings;
  const { db } = await getFb();
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    const gRef = doc(db, 'games', code);
    try {
      await runTransaction(db, async (t) => {
        const snap = await t.get(gRef);
        if (snap.exists()) throw new Error('COLLISION');
        t.set(gRef, { bankerUid: uid, createdAt: serverTimestamp(), startingBalance, status: 'active', currency, goAmount });
        if (bankerProfile) {
          t.set(doc(db, 'games', code, 'players', uid), {
            ...bankerProfile,
            balance: startingBalance,
            joinedAt: serverTimestamp(),
          });
        }
      });
      return code;
    } catch (e) {
      if ((e as Error).message !== 'COLLISION') throw e;
    }
  }
  throw new Error('No se pudo generar un código libre. Intenta de nuevo.');
}

export async function gameExists(code: string): Promise<boolean> {
  return (await getDoc(await gameRef(code))).exists();
}

/** Devuelve true si el usuario pertenece a la partida (jugador o banquero). */
export async function isMember(code: string, uid: string): Promise<boolean> {
  const g = await getDoc(await gameRef(code));
  if (!g.exists()) return false;
  if (g.data().bankerUid === uid) return true;
  return (await getDoc(await playerRef(code, uid))).exists();
}

/** Unirse (o volver a entrar) a una partida. Nunca toca el saldo de un jugador existente. */
export async function joinGame(code: string, uid: string, profile: Profile): Promise<void> {
  const g = await getDoc(await gameRef(code));
  if (!g.exists()) throw new Error('No existe ninguna partida con ese código.');
  if (g.data().status !== 'active') throw new Error('Esa partida ya terminó.');
  const pRef = await playerRef(code, uid);
  const p = await getDoc(pRef);
  if (p.exists()) {
    await updateDoc(pRef, { ...profile });
  } else {
    await setDoc(pRef, { ...profile, balance: g.data().startingBalance, joinedAt: serverTimestamp() });
  }
}

export async function updateProfile(code: string, uid: string, profile: Profile): Promise<void> {
  await updateDoc(await playerRef(code, uid), { ...profile });
}

/** Aplica un movimiento de forma atómica: saldos + registro en el historial. */
export async function applyMovement(code: string, uid: string, m: Movement): Promise<void> {
  const { db } = await getFb();
  const b = writeBatch(db);
  if (m.from !== BANK) b.update(doc(db, 'games', code, 'players', m.from), { balance: increment(-m.amount) });
  if (m.to !== BANK) b.update(doc(db, 'games', code, 'players', m.to), { balance: increment(m.amount) });
  b.set(doc(collection(db, 'games', code, 'transactions')), {
    type: m.type,
    from: m.from,
    to: m.to,
    amount: m.amount,
    note: m.note.trim().slice(0, 80),
    createdAt: serverTimestamp(),
    createdBy: uid,
    undone: false,
  });
  await b.commit();
}

/** Revierte un movimiento (atómico, y solo si no estaba ya deshecho). */
export async function undoMovement(code: string, uid: string, tx: Tx): Promise<void> {
  const { db } = await getFb();
  const txRef = doc(db, 'games', code, 'transactions', tx.id);
  await runTransaction(db, async (t) => {
    const snap = await t.get(txRef);
    if (!snap.exists() || snap.data().undone) throw new Error('Ese movimiento ya fue deshecho.');
    const { from, to, amount } = snap.data() as Tx;
    if (from !== BANK) t.update(doc(db, 'games', code, 'players', from), { balance: increment(amount) });
    if (to !== BANK) t.update(doc(db, 'games', code, 'players', to), { balance: increment(-amount) });
    t.update(txRef, { undone: true, undoneAt: serverTimestamp(), undoneBy: uid });
  });
}

export async function transferBanker(code: string, newUid: string): Promise<void> {
  await updateDoc(await gameRef(code), { bankerUid: newUid });
}
