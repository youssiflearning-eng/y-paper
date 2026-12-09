import { NextResponse } from 'next/server';

/**
 * A probe for the deployment.
 *
 * Every step is wrapped, the answer is always HTTP 200 with JSON, and nothing
 * secret is printed: only whether a variable is present, never its value.
 */
export const dynamic = 'force-dynamic';

interface Step {
  ok: boolean;
  detail?: string;
  error?: string;
  stack?: string;
}

function fail(error: unknown): Step {
  const e = (error ?? {}) as Error;
  return {
    ok: false,
    error: `${e.name ?? 'Error'}: ${e.message ?? String(error)}`,
    stack: (e.stack ?? '').split('\n').slice(0, 8).join('\n'),
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error(`timed out after ${ms}ms`)), ms).unref?.();
    }),
  ]);
}

/** True when the marking model has a key, whichever provider it belongs to. */
function hasModelKey(): boolean {
  return Object.keys(process.env).some(
    (key) => key.endsWith('API_KEY') && !key.includes('FIREBASE') && Boolean(process.env[key]),
  );
}

export async function GET() {
  const steps: Record<string, Step> = {};

  const memory = process.memoryUsage();
  const info = {
    node: process.version,
    execPath: process.execPath,
    platform: `${process.platform}/${process.arch}`,
    argv: process.argv.slice(0, 4),
    cwd: process.cwd(),
    vercel: process.env.VERCEL ?? null,
    region: process.env.VERCEL_REGION ?? null,
    nodeEnv: process.env.NODE_ENV ?? null,
    env: {
      // named by what they do, never by which provider they belong to
      firebaseProject: process.env.FIREBASE_PROJECT_ID ? 'set' : 'missing',
      publicWebConfig: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ? 'set' : 'missing',
      serviceAccount:
        process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_CLIENT_EMAIL
          ? 'set'
          : 'missing',
      modelKey: hasModelKey() ? 'set' : 'missing',
      workerUrl: process.env.WORKER_URL ? 'set' : 'missing',
      workerToken: process.env.WORKER_TOKEN ? 'set' : 'missing',
      siteUrl: process.env.SITE_URL ? 'set' : 'missing',
      quotaLimit: process.env.QUOTA_LIMIT ?? 'default',
    },
    memory: {
      rssMb: Math.round(memory.rss / 1048576),
      heapTotalMb: Math.round(memory.heapTotal / 1048576),
      heapLimitMb: Math.round(
        ((process as unknown as { getMaxHeapSize?: () => number }).getMaxHeapSize?.() ?? 0) / 1048576,
      ),
    },
  };

  try {
    const server = await import('@/lib/firebase/server');
    steps.serverModule = { ok: true, detail: `adminConfigured=${server.isAdminConfigured()}` };
    try {
      const app = server.adminApp();
      steps.adminApp = { ok: true, detail: app?.name ?? 'unnamed' };
    } catch (error) {
      steps.adminApp = fail(error);
    }
    try {
      const auth = await server.adminAuth();
      steps.adminAuth = { ok: true };
      try {
        await withTimeout(auth.verifyIdToken('aaa.bbb.ccc'), 15000);
        steps.verifyIdToken = { ok: true, detail: 'verified an invalid token (unexpected)' };
      } catch (error) {
        steps.verifyIdToken = fail(error);
      }
    } catch (error) {
      steps.adminAuth = fail(error);
    }
  } catch (error) {
    steps.serverModule = fail(error);
  }

  try {
    const client = await import('@/lib/firebase/client');
    steps.clientModule = { ok: true, detail: `configured=${client.isFirebaseConfigured()}` };
  } catch (error) {
    steps.clientModule = fail(error);
  }

  try {
    const auth = await import('@/lib/auth');
    const session = await withTimeout(auth.getSession(), 15000);
    steps.getSession = { ok: true, detail: session ? 'a session was found' : 'no session' };
  } catch (error) {
    steps.getSession = fail(error);
  }

  try {
    const page = await import('@/app/page');
    const element = await withTimeout(
      Promise.resolve((page.default as unknown as () => Promise<unknown>)()),
      15000,
    );
    steps.landingRender = { ok: true, detail: `rendered ${typeof element}` };
  } catch (error) {
    steps.landingRender = fail(error);
  }

  return NextResponse.json({ info, steps }, { status: 200 });
}
