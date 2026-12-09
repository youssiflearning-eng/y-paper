/**
 * The Firebase Admin SDK, on the server only.
 *
 * Two jobs:
 *
 *  1. Verifying a student's identity. That needs the project id and Google's
 *     public signing keys, so it works with nothing but `FIREBASE_PROJECT_ID`.
 *
 *  2. The privileged writes: the quota ledger, the mark runs, and the files.
 *     Those bypass the security rules, so they need a service account. Until one
 *     is configured the server refuses them rather than pretending.
 */
import { cert, getApps, initializeApp, type App, type ServiceAccount } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

export function firebaseProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    'y-papers'
  );
}

export function firebaseStorageBucket(): string {
  return (
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    `${firebaseProjectId()}.firebasestorage.app`
  );
}

/** The service account, from one JSON blob or from the three split variables. */
export function serviceAccount(): ServiceAccount | null {
  const json = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (json && json.trim().length > 0) {
    try {
      const parsed = JSON.parse(json) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.client_email && parsed.private_key) {
        return {
          projectId: parsed.project_id ?? firebaseProjectId(),
          clientEmail: parsed.client_email,
          privateKey: parsed.private_key.replace(/\\n/g, '\n'),
        };
      }
    } catch {
      console.error('[firebase] FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON');
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;
  if (clientEmail && privateKey) {
    return {
      projectId: firebaseProjectId(),
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    };
  }
  return null;
}

/**
 * True when the privileged writes are possible.
 *
 * The service account is what makes them possible in production. Against the
 * local emulator there is no account to have: the emulator grants the
 * privileged path to anyone who asks for it, so the tests can exercise the
 * same code without a credential.
 */
export function isAdminConfigured(): boolean {
  return serviceAccount() !== null || isEmulator();
}

/** True when this process is pointed at the local Firestore emulator. */
export function isEmulator(): boolean {
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST);
}

export function adminApp(): App {
  const existing = getApps();
  if (existing.length > 0) return existing[0];
  const account = serviceAccount();
  // the credential is left out when there is no service account: the emulator
  // needs none, and Google's metadata server is not something to depend on.
  return initializeApp({
    ...(account ? { credential: cert(account) } : {}),
    projectId: account?.projectId ?? firebaseProjectId(),
    storageBucket: firebaseStorageBucket(),
  });
}

export function adminAuth() {
  // `firebase-admin/auth` is loaded on demand, not with the rest of the module.
  // It pulls in the JWKS client, and the version of `jose` that client asks
  // for is published as an ES module only; a runtime that cannot `require` an
  // ES module would then fail while loading this file, and every page that
  // reads a session would go down with it. Loaded here, the failure is one
  // rejected promise inside the caller's own `try`, and the page still renders.
  return import('firebase-admin/auth').then(({ getAuth }) => getAuth(adminApp()));
}

export function adminDb() {
  return getFirestore(adminApp());
}

export function adminStorage() {
  return getStorage(adminApp());
}
