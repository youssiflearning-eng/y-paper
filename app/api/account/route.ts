import { userFromRequest } from '@/lib/auth';
import { deleteAccountData } from '@/lib/account';
import { AdminUnavailableError } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Delete the student.
 *
 * The browser cannot do this on its own: the marking runs and the quota ledger
 * are the server's record, the rules refuse a browser write to them, and only
 * the server may remove a Firebase Auth user. So the request comes here, the
 * session is checked, and the server does the deleting with the service
 * account.
 */
export async function DELETE(request: Request) {
  const user = await userFromRequest(request);
  if (!user) {
    return Response.json({ error: 'unauthenticated' }, { status: 401 });
  }

  try {
    await deleteAccountData(user.id);
    return Response.json({ deleted: true });
  } catch (error) {
    if (error instanceof AdminUnavailableError) {
      return Response.json({ error: 'not_configured' }, { status: 503 });
    }
    console.error('[account] the deletion failed:', (error as Error).message);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}
