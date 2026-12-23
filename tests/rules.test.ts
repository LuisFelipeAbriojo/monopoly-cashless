/**
 * Pruebas de las reglas de seguridad contra el emulador de Firestore.
 * Ejecutar con:  npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';

const CODE = 'MX7K';
const BANKER = 'uid-banquero';
const ANA = 'uid-ana';
const LUIS = 'uid-luis';
const STRANGER = 'uid-extrano';

let env: RulesTestEnvironment;

const profile = (name: string) => ({ name, token: '🎩', color: '#ef4444' });

function dbAs(uid: string | null) {
  return uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore();
}

/** Prepara una partida con banquero-jugador y dos jugadores, saltándose las reglas. */
async function seedGame() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'games', CODE), {
      bankerUid: BANKER,
      createdAt: new Date(),
      startingBalance: 1500,
      status: 'active',
    });
    for (const [uid, name] of [
      [BANKER, 'Banquero'],
      [ANA, 'Ana'],
      [LUIS, 'Luis'],
    ]) {
      await setDoc(doc(db, 'games', CODE, 'players', uid), {
        ...profile(name),
        balance: 1500,
        joinedAt: new Date(),
      });
    }
    await setDoc(doc(db, 'games', CODE, 'transactions', 'tx1'), {
      type: 'salida',
      from: 'BANK',
      to: ANA,
      amount: 200,
      note: '',
      createdAt: new Date(),
      createdBy: BANKER,
      undone: false,
    });
  });
}

const txData = (createdBy: string, over: Record<string, unknown> = {}) => ({
  type: 'transferencia',
  from: ANA,
  to: LUIS,
  amount: 50,
  note: 'Alquiler',
  createdAt: serverTimestamp(),
  createdBy,
  undone: false,
  ...over,
});

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-monopoly',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await env?.cleanup();
});

beforeEach(async () => {
  await env.clearFirestore();
});

describe('Crear partida', () => {
  it('el creador puede crear la partida y su propio jugador en un batch', async () => {
    const db = dbAs(BANKER);
    const b = writeBatch(db);
    b.set(doc(db, 'games', 'AB23'), {
      bankerUid: BANKER,
      createdAt: serverTimestamp(),
      startingBalance: 2000,
      status: 'active',
    });
    b.set(doc(db, 'games', 'AB23', 'players', BANKER), {
      ...profile('Yo'),
      balance: 2000,
      joinedAt: serverTimestamp(),
    });
    await assertSucceeds(b.commit());
  });

  it('no se puede crear una partida a nombre de otro banquero', async () => {
    await assertFails(
      setDoc(doc(dbAs(ANA), 'games', 'AB23'), {
        bankerUid: BANKER,
        createdAt: serverTimestamp(),
        startingBalance: 1500,
        status: 'active',
      }),
    );
  });

  it('rechaza códigos con caracteres confusos (O, 0, I, 1)', async () => {
    await assertFails(
      setDoc(doc(dbAs(BANKER), 'games', 'O0I1'), {
        bankerUid: BANKER,
        createdAt: serverTimestamp(),
        startingBalance: 1500,
        status: 'active',
      }),
    );
  });

  it('nadie puede apoderarse de una partida existente sobrescribiéndola', async () => {
    await seedGame();
    await assertFails(
      setDoc(doc(dbAs(ANA), 'games', CODE), {
        bankerUid: ANA,
        createdAt: serverTimestamp(),
        startingBalance: 1500,
        status: 'active',
      }),
    );
  });

  it('puede crear una partida en modo millones (K/M) con monto de Salida propio', async () => {
    await assertSucceeds(
      setDoc(doc(dbAs(BANKER), 'games', 'KM23'), {
        bankerUid: BANKER,
        createdAt: serverTimestamp(),
        startingBalance: 15000,
        status: 'active',
        currency: 'km',
        goAmount: 2000,
      }),
    );
  });

  it('rechaza un formato de dinero desconocido o un monto de Salida inválido', async () => {
    const base = { bankerUid: BANKER, createdAt: serverTimestamp(), startingBalance: 1500, status: 'active' };
    await assertFails(setDoc(doc(dbAs(BANKER), 'games', 'KM24'), { ...base, currency: 'euros' }));
    await assertFails(setDoc(doc(dbAs(BANKER), 'games', 'KM25'), { ...base, goAmount: 0 }));
    await assertFails(setDoc(doc(dbAs(BANKER), 'games', 'KM26'), { ...base, goAmount: 2.5 }));
  });

  it('nadie (ni el banquero) puede cambiar el formato del dinero ni el monto de Salida a media partida', async () => {
    await seedGame();
    await assertFails(updateDoc(doc(dbAs(BANKER), 'games', CODE), { currency: 'km' }));
    await assertFails(updateDoc(doc(dbAs(BANKER), 'games', CODE), { goAmount: 5000 }));
  });

  it('sin sesión no se puede leer nada', async () => {
    await seedGame();
    await assertFails(getDoc(doc(dbAs(null), 'games', CODE)));
  });
});

describe('Unirse como jugador', () => {
  beforeEach(seedGame);

  it('un jugador nuevo puede unirse con el saldo inicial', async () => {
    const db = dbAs(STRANGER);
    await assertSucceeds(
      setDoc(doc(db, 'games', CODE, 'players', STRANGER), {
        ...profile('Nuevo'),
        balance: 1500,
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it('NO puede unirse con un saldo distinto al inicial', async () => {
    const db = dbAs(STRANGER);
    await assertFails(
      setDoc(doc(db, 'games', CODE, 'players', STRANGER), {
        ...profile('Tramposo'),
        balance: 999999,
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it('NO puede crear el registro de jugador de otra persona', async () => {
    await assertFails(
      setDoc(doc(dbAs(STRANGER), 'games', CODE, 'players', 'otro-uid'), {
        ...profile('Falso'),
        balance: 1500,
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it('NO puede unirse a una partida que no existe', async () => {
    await assertFails(
      setDoc(doc(dbAs(STRANGER), 'games', 'ZZZZ', 'players', STRANGER), {
        ...profile('Nuevo'),
        balance: 1500,
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it('un jugador puede leer la partida, los jugadores y el historial', async () => {
    const db = dbAs(ANA);
    await assertSucceeds(getDoc(doc(db, 'games', CODE)));
    await assertSucceeds(getDoc(doc(db, 'games', CODE, 'players', LUIS)));
    await assertSucceeds(getDoc(doc(db, 'games', CODE, 'transactions', 'tx1')));
  });
});

describe('Un jugador NO puede modificar saldos', () => {
  beforeEach(seedGame);

  it('no puede cambiar su propio saldo', async () => {
    await assertFails(updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', ANA), { balance: 1000000 }));
  });

  it('no puede cambiar su propio saldo con increment()', async () => {
    await assertFails(
      updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', ANA), { balance: increment(500) }),
    );
  });

  it('no puede cambiar su saldo "escondido" junto con su nombre', async () => {
    await assertFails(
      updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', ANA), { name: 'Ana', balance: 5000 }),
    );
  });

  it('no puede sobrescribir su documento completo con otro saldo', async () => {
    await assertFails(
      setDoc(doc(dbAs(ANA), 'games', CODE, 'players', ANA), {
        ...profile('Ana'),
        balance: 9999,
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it('no puede cambiar el saldo de otro jugador', async () => {
    await assertFails(updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', LUIS), { balance: 0 }));
  });

  it('no puede cambiar el nombre de otro jugador', async () => {
    await assertFails(updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', LUIS), { name: 'Tonto' }));
  });

  it('no puede borrar su registro (para volver a entrar con saldo nuevo)', async () => {
    await assertFails(deleteDoc(doc(dbAs(ANA), 'games', CODE, 'players', ANA)));
  });

  it('no puede registrar movimientos', async () => {
    await assertFails(setDoc(doc(collection(dbAs(ANA), 'games', CODE, 'transactions')), txData(ANA)));
  });

  it('no puede marcar un movimiento como deshecho', async () => {
    await assertFails(
      updateDoc(doc(dbAs(ANA), 'games', CODE, 'transactions', 'tx1'), {
        undone: true,
        undoneAt: serverTimestamp(),
        undoneBy: ANA,
      }),
    );
  });

  it('no puede borrar movimientos', async () => {
    await assertFails(deleteDoc(doc(dbAs(ANA), 'games', CODE, 'transactions', 'tx1')));
  });

  it('no puede hacerse banquero', async () => {
    await assertFails(updateDoc(doc(dbAs(ANA), 'games', CODE), { bankerUid: ANA }));
  });

  it('no puede cambiar el saldo inicial de la partida', async () => {
    await assertFails(updateDoc(doc(dbAs(ANA), 'games', CODE), { startingBalance: 99999 }));
  });

  it('sí puede cambiar su nombre, ficha y color', async () => {
    await assertSucceeds(
      updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', ANA), {
        name: 'Ana María',
        token: '🚗',
        color: '#3b82f6',
      }),
    );
  });
});

describe('El banquero', () => {
  beforeEach(seedGame);

  it('puede transferir entre jugadores de forma atómica (saldos + movimiento)', async () => {
    const db = dbAs(BANKER);
    const b = writeBatch(db);
    b.update(doc(db, 'games', CODE, 'players', ANA), { balance: increment(-50) });
    b.update(doc(db, 'games', CODE, 'players', LUIS), { balance: increment(50) });
    b.set(doc(collection(db, 'games', CODE, 'transactions')), txData(BANKER));
    await assertSucceeds(b.commit());
  });

  it('puede dejar un saldo en negativo', async () => {
    await assertSucceeds(updateDoc(doc(dbAs(BANKER), 'games', CODE, 'players', ANA), { balance: -300 }));
  });

  it('no puede usar montos con decimales ni negativos en un movimiento', async () => {
    const db = dbAs(BANKER);
    await assertFails(setDoc(doc(collection(db, 'games', CODE, 'transactions')), txData(BANKER, { amount: 10.5 })));
    await assertFails(setDoc(doc(collection(db, 'games', CODE, 'transactions')), txData(BANKER, { amount: -10 })));
  });

  it('no puede firmar un movimiento a nombre de otro', async () => {
    await assertFails(setDoc(doc(collection(dbAs(BANKER), 'games', CODE, 'transactions')), txData(ANA)));
  });

  it('puede deshacer un movimiento una sola vez', async () => {
    const ref = doc(dbAs(BANKER), 'games', CODE, 'transactions', 'tx1');
    const undo = { undone: true, undoneAt: serverTimestamp(), undoneBy: BANKER };
    await assertSucceeds(updateDoc(ref, undo));
    await assertFails(updateDoc(ref, undo));
  });

  it('no puede alterar el monto de un movimiento ya registrado', async () => {
    await assertFails(updateDoc(doc(dbAs(BANKER), 'games', CODE, 'transactions', 'tx1'), { amount: 1 }));
  });

  it('no puede cambiar el nombre de un jugador', async () => {
    await assertFails(updateDoc(doc(dbAs(BANKER), 'games', CODE, 'players', ANA), { name: 'X' }));
  });

  it('puede ceder el rol a un jugador existente', async () => {
    await assertSucceeds(updateDoc(doc(dbAs(BANKER), 'games', CODE), { bankerUid: ANA }));
  });

  it('no puede ceder el rol a alguien que no es jugador', async () => {
    await assertFails(updateDoc(doc(dbAs(BANKER), 'games', CODE), { bankerUid: STRANGER }));
  });

  it('después de ceder el rol, el antiguo banquero ya no puede tocar saldos y el nuevo sí', async () => {
    await updateDoc(doc(dbAs(BANKER), 'games', CODE), { bankerUid: ANA });
    await assertFails(updateDoc(doc(dbAs(BANKER), 'games', CODE, 'players', LUIS), { balance: 0 }));
    await assertFails(setDoc(doc(collection(dbAs(BANKER), 'games', CODE, 'transactions')), txData(BANKER)));
    await assertSucceeds(updateDoc(doc(dbAs(ANA), 'games', CODE, 'players', LUIS), { balance: 0 }));
  });
});
