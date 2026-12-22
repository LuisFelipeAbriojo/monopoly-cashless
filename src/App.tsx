import { useEffect, useState } from 'react';
import { ensureSignedIn } from './lib/firebase';
import { isMember } from './lib/api';
import { STORAGE_CODE } from './lib/constants';
import Home from './screens/Home';
import GameScreen from './screens/GameScreen';

type Phase = { name: 'boot' } | { name: 'error'; message: string } | { name: 'home' } | { name: 'game'; code: string };

export default function App() {
  const [uid, setUid] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: 'boot' });

  useEffect(() => {
    (async () => {
      try {
        const { uid } = await ensureSignedIn();
        setUid(uid);
        // Reingreso automático: si guardamos un código y seguimos siendo parte de la partida.
        const saved = localStorage.getItem(STORAGE_CODE);
        if (saved && (await isMember(saved, uid))) {
          setPhase({ name: 'game', code: saved });
        } else {
          if (saved) localStorage.removeItem(STORAGE_CODE);
          setPhase({ name: 'home' });
        }
      } catch (e) {
        console.error(e);
        setPhase({ name: 'error', message: (e as Error).message });
      }
    })();
  }, []);

  const enter = (code: string) => {
    localStorage.setItem(STORAGE_CODE, code);
    setPhase({ name: 'game', code });
  };
  const leave = () => {
    localStorage.removeItem(STORAGE_CODE);
    setPhase({ name: 'home' });
  };

  if (phase.name === 'boot') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 text-stone-500">
        <div className="size-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        Conectando…
      </div>
    );
  }
  if (phase.name === 'error') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-4xl">😵</p>
        <p className="font-semibold text-stone-800">No se pudo conectar</p>
        <p className="text-sm text-stone-500">{phase.message}</p>
        <button onClick={() => location.reload()} className="rounded-2xl bg-emerald-600 px-6 py-3 font-bold text-white">
          Reintentar
        </button>
      </div>
    );
  }
  if (phase.name === 'home' || !uid) return <Home uid={uid!} onEnter={enter} />;
  return <GameScreen key={phase.code} code={phase.code} uid={uid} onLeave={leave} />;
}
