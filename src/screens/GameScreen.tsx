import { useEffect, useMemo, useRef, useState } from 'react';
import ActionSheet, { ACTIONS, type ActionKind } from '../components/ActionSheet';
import { BalanceHero, PlayerRow } from '../components/Balance';
import History, { describeTx, RecentMoves, TX_META } from '../components/History';
import ProfileForm from '../components/ProfileForm';
import { Button, Label, Sheet, Token } from '../components/ui';
import { applyMovement, joinGame, transferBanker, undoMovement, updateProfile } from '../lib/api';
import { STORAGE_PROFILE } from '../lib/constants';
import { money, setMoneyMode, signedMoney } from '../lib/format';
import type { Movement, Profile, Tx } from '../lib/types';
import { useGame } from '../lib/useGame';

type Modal =
  | { name: 'action'; kind: ActionKind | null; player: string | null }
  | { name: 'undo'; tx: Tx }
  | { name: 'transfer' }
  | { name: 'menu' }
  | { name: 'profile' }
  | null;

function friendlyError(e: unknown): string {
  const msg = (e as Error)?.message ?? String(e);
  if (msg.includes('permission')) return 'Permiso denegado: solo el banquero puede hacer eso.';
  if (msg.includes('offline') || msg.includes('unavailable')) return 'Sin conexión. Revisa tu internet.';
  return msg;
}

export default function GameScreen({ code, uid, onLeave }: { code: string; uid: string; onLeave: () => void }) {
  const { game, players, txs, loading, notFound, error, online } = useGame(code);
  // El formato del dinero (clásico o K/M) es de la partida: se aplica a toda la pantalla.
  if (game) setMoneyMode(game.currency);
  const [modal, setModal] = useState<Modal>(null);
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (notFound) onLeave();
  }, [notFound, onLeave]);

  const me = players.find((p) => p.uid === uid) ?? null;
  const isBanker = game?.bankerUid === uid;
  const lastUndoable = useMemo(() => txs.find((t) => !t.undone) ?? null, [txs]);
  const historyRef = useRef<HTMLElement>(null);

  // Re-dibuja cada 20 s para que "hace 1 min" se mantenga al día.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 20000);
    return () => clearInterval(t);
  }, []);

  // Solo avisamos de "sin conexión" si dura más de 3 s (evita parpadeos al abrir).
  const [showOffline, setShowOffline] = useState(false);
  useEffect(() => {
    if (online) {
      setShowOffline(false);
      return;
    }
    const t = setTimeout(() => setShowOffline(true), 3000);
    return () => clearTimeout(t);
  }, [online]);

  // Aviso arriba por cada movimiento nuevo (o deshecho) que hizo OTRA persona,
  // aunque no toque mi dinero: así todos ven lo que pasa en la mesa.
  const seen = useRef<Map<string, boolean> | null>(null);
  useEffect(() => {
    if (loading) return;
    const prev = seen.current;
    seen.current = new Map(txs.map((t) => [t.id, t.undone]));
    if (!prev) return; // primera carga: no avisar del historial viejo
    for (const t of [...txs].reverse()) {
      if (t.createdBy === uid) continue; // lo hice yo: ya vi la confirmación
      const meta = TX_META[t.type] ?? TX_META.libre;
      if (!prev.has(t.id) && !t.undone) {
        setToast({ text: `${meta.icon} ${describeTx(t, players)}`, kind: 'ok' });
      } else if (prev.get(t.id) === false && t.undone) {
        setToast({ text: `↩︎ Se deshizo: ${describeTx(t, players)}`, kind: 'ok' });
      }
    }
  }, [txs, loading, uid, players]);
  const negatives = players.filter((p) => p.balance < 0);

  // Aviso cuando me ceden o me quitan el rol de banquero.
  const [prevBanker, setPrevBanker] = useState<string | null>(null);
  useEffect(() => {
    if (!game) return;
    if (prevBanker && prevBanker !== game.bankerUid) {
      if (game.bankerUid === uid) setToast({ text: '🏦 ¡Ahora tú eres el banquero!', kind: 'ok' });
      else if (prevBanker === uid) setToast({ text: 'Cediste el rol de banquero', kind: 'ok' });
    }
    setPrevBanker(game.bankerUid);
  }, [game, prevBanker, uid]);

  async function submit(m: Movement) {
    try {
      await applyMovement(code, uid, m);
      setToast({ text: '✓ ' + describeTx(m, players), kind: 'ok' });
    } catch (e) {
      setToast({ text: friendlyError(e), kind: 'err' });
      throw e;
    }
  }

  async function doUndo(tx: Tx) {
    try {
      await undoMovement(code, uid, tx);
      setToast({ text: '↩︎ Movimiento deshecho', kind: 'ok' });
      setModal(null);
    } catch (e) {
      setToast({ text: friendlyError(e), kind: 'err' });
    }
  }

  async function doTransfer(newUid: string) {
    try {
      await transferBanker(code, newUid);
      setModal(null);
    } catch (e) {
      setToast({ text: friendlyError(e), kind: 'err' });
    }
  }

  async function saveProfile(p: Profile) {
    try {
      if (me) await updateProfile(code, uid, p);
      else await joinGame(code, uid, p); // el banquero que no jugaba se une como jugador
      localStorage.setItem(STORAGE_PROFILE, JSON.stringify(p));
      setModal(null);
    } catch (e) {
      setToast({ text: friendlyError(e), kind: 'err' });
    }
  }

  async function share() {
    const url = `${location.origin}/?c=${code}`;
    const text = `Únete a mi partida de Monopoly con el código ${code}`;
    try {
      if (navigator.share) await navigator.share({ title: 'Banco Monopoly', text, url });
      else {
        await navigator.clipboard.writeText(`${text}: ${url}`);
        setToast({ text: 'Enlace copiado', kind: 'ok' });
      }
    } catch {
      /* el usuario canceló */
    }
  }

  if (error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-stone-600">{friendlyError(error)}</p>
        <Button onClick={() => location.reload()}>Reintentar</Button>
        <Button variant="ghost" onClick={onLeave}>
          Salir
        </Button>
      </div>
    );
  }

  if (loading || !game) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <div className="size-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  const banker = players.find((p) => p.uid === game.bankerUid);

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      {/* Encabezado */}
      <header className="mb-4 flex items-center gap-2">
        <button onClick={share} className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 ring-1 ring-stone-200 active:bg-stone-100">
          <span className="text-xs font-semibold text-stone-400 uppercase">Código</span>
          <span className="font-mono text-2xl font-black tracking-widest text-stone-900">{code}</span>
          <span className="text-stone-400">↗</span>
        </button>
        <div className="flex-1" />
        {isBanker && <span className="rounded-full bg-amber-100 px-3 py-1 text-sm font-bold text-amber-800">🏦 Banquero</span>}
        <button
          onClick={() => setModal({ name: 'menu' })}
          className="flex size-12 items-center justify-center rounded-2xl text-2xl text-stone-600 active:bg-stone-200"
          aria-label="Menú"
        >
          ⋯
        </button>
      </header>

      <div className="space-y-5">
        {me && <BalanceHero player={me} isBanker={isBanker} />}

        {showOffline && (
          <div className="rounded-2xl bg-amber-100 p-3 text-sm font-semibold text-amber-900 ring-1 ring-amber-300">
            📡 Sin conexión. Los saldos pueden no estar al día; se actualizarán solos al reconectar.
          </div>
        )}

        {!isBanker && (
          <RecentMoves
            txs={txs}
            players={players}
            myUid={uid}
            onSeeAll={() => historyRef.current?.scrollIntoView({ behavior: 'smooth' })}
          />
        )}

        {!me && !isBanker && (
          <p className="rounded-2xl bg-amber-50 p-4 text-amber-900">Estás viendo la partida como espectador.</p>
        )}

        {negatives.length > 0 && (
          <div className="rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-700 ring-1 ring-red-200">
            ⚠️ En negativo: {negatives.map((p) => `${p.name} (${money(p.balance)})`).join(', ')}
          </div>
        )}

        {/* Panel del banquero */}
        {isBanker && (
          <section>
            <Label>Acciones del banco</Label>
            <div className="grid grid-cols-2 gap-3">
              {ACTIONS.map((a, i) => (
                <button
                  key={a.kind}
                  onClick={() => setModal({ name: 'action', kind: a.kind, player: null })}
                  disabled={players.length === 0 || (a.kind === 'transferencia' && players.length < 2)}
                  className={`flex min-h-20 flex-col items-start justify-between rounded-2xl p-3 text-left shadow-sm disabled:opacity-40 ${a.color} ${
                    i < 2 ? 'min-h-24' : ''
                  }`}
                >
                  <span className="text-2xl">{TX_META[a.kind].icon}</span>
                  <span>
                    <span className="block font-bold leading-tight">{a.title}</span>
                    <span className="text-xs opacity-70">{a.kind === 'salida' ? signedMoney(game.goAmount) : a.hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <Button
              variant="secondary"
              className="mt-3 w-full text-base"
              disabled={!lastUndoable}
              onClick={() => lastUndoable && setModal({ name: 'undo', tx: lastUndoable })}
            >
              ↩︎ Deshacer último movimiento
            </Button>
          </section>
        )}

        {/* Jugadores */}
        <section>
          <Label>
            Jugadores ({players.length}){isBanker && players.length > 0 && <span className="normal-case"> · toca uno para moverle dinero</span>}
          </Label>
          {players.length === 0 ? (
            <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-stone-200">
              <p className="text-stone-500">Aún no hay jugadores.</p>
              <p className="mt-1 text-stone-500">
                Comparte el código <b className="font-mono text-stone-900">{code}</b>
              </p>
              <Button className="mx-auto mt-4" onClick={share}>
                Compartir invitación
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {players.map((p) => (
                <PlayerRow
                  key={p.uid}
                  player={p}
                  isMe={p.uid === uid}
                  isBanker={p.uid === game.bankerUid}
                  onClick={isBanker ? () => setModal({ name: 'action', kind: null, player: p.uid }) : undefined}
                />
              ))}
            </div>
          )}
          {!banker && !isBanker && <p className="mt-2 text-sm text-stone-500">🏦 El banquero no está jugando.</p>}
        </section>

        {/* Historial */}
        <section ref={historyRef}>
          <Label>Historial</Label>
          <History txs={txs} players={players} myUid={uid} />
        </section>
      </div>

      {/* Modales */}
      {modal?.name === 'action' && (
        <ActionSheet
          kind={modal.kind}
          initialPlayer={modal.player}
          players={players}
          goAmount={game.goAmount}
          onClose={() => setModal(null)}
          onSubmit={submit}
        />
      )}

      {modal?.name === 'undo' && (
        <Sheet title="¿Deshacer movimiento?" onClose={() => setModal(null)}>
          <div className="mb-5 rounded-2xl bg-white p-4 text-center ring-1 ring-stone-200">
            <p className="text-4xl">{TX_META[modal.tx.type]?.icon}</p>
            <p className="mt-2 text-lg font-bold">{describeTx(modal.tx, players)}</p>
            {modal.tx.note && <p className="text-stone-500">“{modal.tx.note}”</p>}
            <p className="mt-2 text-sm text-stone-500">Se devolverá el dinero y quedará tachado en el historial.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setModal(null)}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => doUndo(modal.tx)}>
              Deshacer
            </Button>
          </div>
        </Sheet>
      )}

      {modal?.name === 'transfer' && (
        <TransferSheet players={players.filter((p) => p.uid !== uid)} onClose={() => setModal(null)} onConfirm={doTransfer} />
      )}

      {modal?.name === 'profile' && (
        <ProfileSheet
          initial={me ?? JSON.parse(localStorage.getItem(STORAGE_PROFILE) ?? 'null') ?? { name: '', token: '🎩', color: '#22c55e' }}
          takenTokens={players.filter((p) => p.uid !== uid).map((p) => p.token)}
          joining={!me}
          onClose={() => setModal(null)}
          onSave={saveProfile}
        />
      )}

      {modal?.name === 'menu' && (
        <Sheet title="Opciones" onClose={() => setModal(null)}>
          <div className="space-y-3">
            <Button variant="secondary" className="w-full" onClick={share}>
              📤 Invitar jugadores ({code})
            </Button>
            <Button variant="secondary" className="w-full" onClick={() => setModal({ name: 'profile' })}>
              {me ? '✏️ Cambiar nombre o ficha' : '🎲 Unirme también como jugador'}
            </Button>
            {isBanker && (
              <Button
                variant="secondary"
                className="w-full"
                disabled={players.filter((p) => p.uid !== uid).length === 0}
                onClick={() => setModal({ name: 'transfer' })}
              >
                🏦 Ceder rol de banquero
              </Button>
            )}
            <Button
              variant="ghost"
              className="w-full text-red-600"
              onClick={() => {
                if (confirm(isBanker ? 'Eres el banquero. Si sales, podrás volver con el código desde este mismo celular. ¿Salir?' : '¿Salir de la partida? Podrás volver con el código.'))
                  onLeave();
              }}
            >
              Salir de la partida
            </Button>
            <p className="pt-2 text-center text-xs text-stone-400">Saldo inicial: {money(game.startingBalance)} · Salida: {money(game.goAmount)}
              {game.currency === 'km' && ' · Montos en K/M'}
            </p>
          </div>
        </Sheet>
      )}

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-50 flex justify-center px-4">
          <div
            className={`rounded-2xl px-5 py-3 font-semibold text-white shadow-xl animate-sheet ${toast.kind === 'ok' ? 'bg-stone-900' : 'bg-red-600'}`}
          >
            {toast.text}
          </div>
        </div>
      )}
    </main>
  );
}

function TransferSheet({
  players,
  onClose,
  onConfirm,
}: {
  players: { uid: string; name: string; token: string; color: string }[];
  onClose: () => void;
  onConfirm: (uid: string) => Promise<void>;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const target = players.find((p) => p.uid === sel);
  return (
    <Sheet title="Ceder rol de banquero" onClose={onClose}>
      <p className="mb-4 text-stone-500">El nuevo banquero podrá mover saldos. Tú solo podrás ver (y conservas tu saldo).</p>
      <div className="mb-5 space-y-2">
        {players.map((p) => (
          <button
            key={p.uid}
            onClick={() => setSel(p.uid)}
            className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left ${sel === p.uid ? 'bg-emerald-50 ring-2 ring-emerald-600' : 'bg-white ring-1 ring-stone-200'}`}
          >
            <Token token={p.token} color={p.color} size="sm" />
            <span className="font-semibold">{p.name}</span>
          </button>
        ))}
      </div>
      <Button
        className="w-full"
        disabled={!target || busy}
        onClick={async () => {
          setBusy(true);
          await onConfirm(sel!);
          setBusy(false);
        }}
      >
        {target ? `Hacer banquero a ${target.name}` : 'Elige un jugador'}
      </Button>
    </Sheet>
  );
}

function ProfileSheet({
  initial,
  takenTokens,
  joining,
  onClose,
  onSave,
}: {
  initial: Profile;
  takenTokens: string[];
  joining: boolean;
  onClose: () => void;
  onSave: (p: Profile) => Promise<void>;
}) {
  const [p, setP] = useState<Profile>({ name: initial.name, token: initial.token, color: initial.color });
  const [busy, setBusy] = useState(false);
  return (
    <Sheet title={joining ? 'Unirme como jugador' : 'Mi perfil'} onClose={onClose}>
      <ProfileForm value={p} onChange={setP} takenTokens={takenTokens} />
      <Button
        className="mt-5 w-full"
        disabled={!p.name.trim() || busy}
        onClick={async () => {
          setBusy(true);
          await onSave({ ...p, name: p.name.trim() });
          setBusy(false);
        }}
      >
        Guardar
      </Button>
    </Sheet>
  );
}
