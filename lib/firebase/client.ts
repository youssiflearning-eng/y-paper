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
  getRedirectResult,
  onIdTokenChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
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

function googleProvider(): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return provider;
}

/**
 * Google, and only Google.
 *
 * The popup is the right way in: it keeps the tab the student was reading, and
 * if they close it nothing has happened. But a popup can also be blocked — by
 * the browser, by an extension, by an in-app webview that has no popups at all
 * (Instagram, WhatsApp and the like, which is exactly where a link from a
 * friend gets opened). When that happens the sign-in used to end there.
 *
 * So: try the popup, and if it is blocked, take the whole page to Google
 * instead. The redirect comes back to the same URL with the credential in the
 * URL fragment, which `completeRedirectSignIn` picks up on the next load.
 * Between the two, there is no browser in which the button does nothing.
 */
export async function signInWithGoogle(): Promise<User | null> {
  try {
    const credential = await signInWithPopup(auth(), googleProvider());
    return credential.user;
  } catch (cause) {
    const code = (cause as { code?: string })?.code ?? '';
    const blocked =
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/web-storage-unsupported';
    if (!blocked) throw cause;
    // the page is about to leave; the return trip finishes the sign-in
    await signInWithRedirect(auth(), googleProvider());
    return null;
  }
}

/**
 * Finish a sign-in that came back from Google.
 *
 * Resolves to the user when this page load is the return leg of a redirect
 * sign-in, and to null on every ordinary load (where there is nothing to
 * collect and the promise resolves immediately).
 */
export async function completeRedirectSignIn(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth());
    return result?.user ?? null;
  } catch {
    return null;
  }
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
 * Make sure the cookie is holding a token that still works, right now.
 *
 * `getIdToken()` hands back the cached token when it is still good and mints a
 * new one when it is not — which is exactly the guarantee the caller needs
 * before it asks Storage for a file. The failure this prevents is specific: a
 * tab left open for an hour keeps a cookie whose Max-Age is one hour, the
 * Storage rules look at that cookie, and the answer is 403 on a file the
 * student owns. Firing this before the read (and whenever the tab comes back
 * into view) means the cookie is never older than the page that used it.
 */
export async function refreshSession(): Promise<void> {
  const user = auth().currentUser;
  if (!user) return;
  try {
    await user.getIdToken();
    await writeSessionCookie(user);
  } catch {
    // signed out or offline: the caller will fail its read and say so
  }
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
