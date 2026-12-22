import { initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';

export interface Fb {
  auth: Auth;
  db: Firestore;
}

const useEmulator = import.meta.env.VITE_USE_EMULATOR === 'true';

/**
 * Obtiene la configuración de Firebase:
 *  1. Emulador local (npm run dev:emu)
 *  2. Variables VITE_FIREBASE_* en .env.local (opcional)
 *  3. Automática desde Firebase Hosting (/__/firebase/init.json) ← lo normal en producción
 */
async function loadConfig(): Promise<FirebaseOptions> {
  if (useEmulator) {
    return { apiKey: 'demo-key', projectId: 'demo-monopoly', authDomain: 'demo-monopoly.firebaseapp.com', appId: 'demo' };
  }
  const env = import.meta.env;
  if (env.VITE_FIREBASE_API_KEY) {
    return {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    };
  }
  const res = await fetch('/__/firebase/init.json');
  if (!res.ok) throw new Error('No se encontró la configuración de Firebase.');
  return res.json();
}

let fbPromise: Promise<Fb> | null = null;

export function getFb(): Promise<Fb> {
  fbPromise ??= (async () => {
    const app = initializeApp(await loadConfig());
    const auth = getAuth(app);
    const db = getFirestore(app);
    if (useEmulator) {
      const host = location.hostname;
      connectAuthEmulator(auth, `http://${host}:9099`, { disableWarnings: true });
      connectFirestoreEmulator(db, host, 8080);
    }
    return { auth, db };
  })();
  return fbPromise;
}

/** Inicia sesión anónima (o reutiliza la existente, que persiste en el navegador). */
export async function ensureSignedIn(): Promise<{ fb: Fb; uid: string }> {
  const fb = await getFb();
  await fb.auth.authStateReady();
  const user = fb.auth.currentUser ?? (await signInAnonymously(fb.auth)).user;
  return { fb, uid: user.uid };
}
