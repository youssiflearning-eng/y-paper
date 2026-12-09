/**
 * Every server-side secret the product needs, read in one place.
 *
 * There is not one public environment variable in this product: nothing
 * configuration-shaped reaches the browser. The viewer, the picker and the entry
 * screen read no config from the client; the model key, the database, the storage
 * and the worker are all server-side.
 */
export interface ServerEnv {
  databaseUrl: string | undefined;
  authSecret: string | undefined;
  authUrl: string | undefined;
  googleClientId: string | undefined;
  googleClientSecret: string | undefined;
  markingProvider: string;
  quotaLimit: number;
  workerUrl: string;
  workerToken: string | undefined;
  modelKey: string | undefined;
}

export function serverEnv(): ServerEnv {
  return {
    databaseUrl: process.env.DATABASE_URL,
    authSecret: process.env.AUTH_SECRET,
    authUrl: process.env.AUTH_URL,
    googleClientId: process.env.GOOGLE_CLIENT_ID,
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET,
    markingProvider: process.env.MARKING_PROVIDER || 'gemini',
    quotaLimit: Number(process.env.QUOTA_LIMIT || '5'),
    // A trailing slash on WORKER_URL turns every request into "//render" and the
    // worker answers 404, so it is stripped here, once.
    workerUrl: (process.env.WORKER_URL || '').replace(/\/+$/, ''),
    workerToken: process.env.WORKER_TOKEN,
    modelKey: process.env.GEMINI_API_KEY,
  };
}

export function isDatabaseConfigured(): boolean {
  return Boolean(serverEnv().databaseUrl);
}
