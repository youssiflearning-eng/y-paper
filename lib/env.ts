/**
 * Every server-side secret the product needs, read in one place.
 *
 * The Firebase project's public web configuration is the only configuration the
 * browser sees, and it is not a secret: it is protected by `firestore.rules`
 * and `storage.rules`. Everything that can spend money or bypass those rules —
 * the service account, the model key, the worker token — stays on the server.
 */
export interface ServerEnv {
  firebaseProjectId: string;
  serviceAccountJson: string | undefined;
  firebaseClientEmail: string | undefined;
  firebasePrivateKey: string | undefined;
  storageBucket: string;
  markingProvider: string;
  quotaLimit: number;
  workerUrl: string;
  workerToken: string | undefined;
  modelKey: string | undefined;
}

export function serverEnv(): ServerEnv {
  return {
    firebaseProjectId:
      process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'y-papers',
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON,
    firebaseClientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    firebasePrivateKey: process.env.FIREBASE_PRIVATE_KEY,
    storageBucket:
      process.env.FIREBASE_STORAGE_BUCKET ||
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
      'y-papers.firebasestorage.app',
    markingProvider: process.env.MARKING_PROVIDER || 'gemini',
    quotaLimit: Number(process.env.QUOTA_LIMIT || '5'),
    // A trailing slash on WORKER_URL turns every request into "//render" and the
    // worker answers 404, so it is stripped here, once.
    workerUrl: (process.env.WORKER_URL || '').replace(/\/+$/, ''),
    workerToken: process.env.WORKER_TOKEN,
    modelKey: process.env.GEMINI_API_KEY,
  };
}

/** True when the marking model can be called. */
export function isModelConfigured(): boolean {
  return Boolean(serverEnv().modelKey);
}

/** True when the annotator worker can be reached. */
export function isWorkerConfigured(): boolean {
  const env = serverEnv();
  return Boolean(env.workerUrl && env.workerToken);
}
