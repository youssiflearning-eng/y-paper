import { userFromRequest } from '@/lib/auth';
import { AdminUnavailableError } from '@/lib/db';
import { getQuota } from '@/lib/quota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The chip's source of truth.
 *
 * The count is derived from the ledger on the server, never from a counter in
 * the browser, and the answer carries the remaining count in a header so the
 * UI never has to ask twice.
 */
export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) {
    return Response.json({ error: 'unauthenticated' }, { status: 401 });
  }

  try {
    const quota = await getQuota(user.id);
    return Response.json(quota, {
      headers: { 'X-Quota-Remaining': String(quota.remaining) },
    });
  } catch (error) {
    if (error instanceof AdminUnavailableError) {
      return Response.json({ error: 'not_configured' }, { status: 503 });
    }
    console.error('[quota] read failed:', (error as Error).message);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}
