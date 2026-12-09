/**
 * The Firebase Web SDK, in the browser only.
 *
 * The public configuration is the Firebase project's own web configuration: it
 * is designed to be readable by the browser and it is protected by the security
 * rules in `firestore.rules` and `storage.rules`, not by secrecy. Nothing here
 * is a secret, and no secret is ever imported by this file.
 *
 * Sign-in, the student's own papers, their ink and their files are all handled
 * by the client SDK directly, against the rules. The server never holds a
 * student's password and never proxies a sign-in.
 */
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  onIdTokenChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import { getStorage, type FirebaseStorage } from 'firebase/storage';

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
};

/** True when the deployment has the Firebase project's web configuration. */
export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
}

let app: FirebaseApp | null = null;

export function firebaseApp(): FirebaseApp {
  if (app) return app;
  app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  return app;
}

let firestoreDb: Firestore | null = null;

/**
 * Firestore with a persistent cache, so a student's ink is on the device and a
 * lost connection does not lose the writing.
 */
export function firestore(): Firestore {
  if (firestoreDb) return firestoreDb;
  const target = firebaseApp();
  try {
    firestoreDb = initializeFirestore(target, {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    // IndexedDB can be unavailable (private browsing, a locked-down browser).
    // The app still works, it just does not cache.
    firestoreDb = getFirestore(target);
  }
  return firestoreDb;
}

export function auth(): Auth {
  return getAuth(firebaseApp());
}

export function storage(): FirebaseStorage {
  return getStorage(firebaseApp());
}

/** Google only. The product has no other way in. */
export async function signInWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth(), provider);
  return credential.user;
}

export async function signOutOfFirebase(): Promise<void> {
  await signOut(auth());
  // the cookie goes with it, so the server stops seeing a session at once
  await writeSessionCookie(null);
}

/** The session cookie the server reads. It carries the Firebase ID token. */
export const SESSION_COOKIE = 'yp_token';

/** The Authorization header an API call carries. */
export async function authHeaders(): Promise<Record<string, string>> {
  const user = auth().currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { authorization: `Bearer ${token}` };
}

export async function prepareAuth(): Promise<void> {
  const instance = auth();
  try {
    await setPersistence(instance, browserLocalPersistence);
  } catch {
    // A browser that refuses persistent storage still signs in, just for the tab.
  }
}

/**
 * Mirror the signed-in state into a cookie the server can read.
 *
 * The cookie holds a Firebase ID token, which is short-lived and is refreshed
 * here. The server verifies it before it believes anything in it.
 */
export async function writeSessionCookie(user: User | null): Promise<void> {
  if (typeof document === 'undefined') return;
  const secure = window.location.protocol === 'https:';
  if (!user) {
    document.cookie = `${SESSION_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax${secure ? '; Secure' : ''}`;
    return;
  }
  const token = await user.getIdToken();
  document.cookie = `${SESSION_COOKIE}=${token}; Path=/; Max-Age=3600; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/**
 * Keep the cookie's token fresh for as long as the tab is open.
 *
 * `onIdTokenChanged` fires on sign-in, on sign-out and on every token
 * refresh, which is what the cookie needs: a Firebase ID token lasts an hour,
 * and a student who leaves the tab open must not fall out of the session.
 */
export function watchSession(onChange?: (user: User | null) => void): () => void {
  const instance = auth();
  return onIdTokenChanged(instance, (user) => {
    void writeSessionCookie(user);
    onChange?.(user);
  });
}
