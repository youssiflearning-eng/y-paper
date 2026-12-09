import { getSession } from '@/lib/auth';
import { getQuota } from '@/lib/quota';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** The chip's state. The number is derived from the ledger, never from the client. */
export async function GET() {
  const session = await getSession();
  if (!session?.user) {
    return Response.json({ error: 'unauthenticated' }, { status: 401 });
  }
  const quota = await getQuota(session.user.id);
  return Response.json(quota, {
    headers: { 'X-Quota-Remaining': String(quota.remaining) },
  });
}
