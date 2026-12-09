import { getSession } from '@/lib/auth';
import { appendInkOps, getInkOps, getInkVersion, getPaper } from '@/lib/papers';
import type { InkOp } from '@/lib/papers';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_OPS = 400;
const MAX_POINTS = 4000;

function validOps(ops: unknown): ops is InkOp[] {
  if (!Array.isArray(ops) || ops.length === 0 || ops.length > MAX_OPS) return false;
  return ops.every((op) => {
    if (!op || typeof op !== 'object') return false;
    const candidate = op as Record<string, unknown>;
    if (candidate.kind !== 'stroke' && candidate.kind !== 'erase') return false;
    if (candidate.kind === 'erase') {
      return typeof candidate.id === 'string' && candidate.id.length < 64;
    }
    return (
      Array.isArray(candidate.points) &&
      candidate.points.length >= 1 &&
      candidate.points.length <= MAX_POINTS &&
      candidate.points.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          Number.isFinite(p[0]) &&
          Number.isFinite(p[1]),
      )
    );
  });
}

/** Append to the op log. The log, not a picture, is what the ink is. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string; page: string }> },
) {
  const { paperId, page } = await params;
  const session = await getSession();
  if (!session?.user) return Response.json({ error: 'unauthenticated' }, { status: 401 });

  const userId = session.user.id;
  const paper = await getPaper(userId, paperId);
  if (!paper) return Response.json({ error: 'forbidden' }, { status: 403 });

  const pageNo = Number(page);
  if (!Number.isInteger(pageNo) || pageNo < 1 || pageNo > 200) {
    return Response.json({ error: 'bad_request', detail: 'page out of range' }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    baseVersion?: number;
    ops?: unknown;
  } | null;
  if (!body || !validOps(body.ops)) {
    return Response.json({ error: 'bad_request', detail: 'malformed ink ops' }, { status: 400 });
  }

  const current = await getInkVersion(userId, paperId, pageNo);
  const baseVersion = Number(body.baseVersion ?? current);
  if (baseVersion !== current) {
    return Response.json(
      { error: 'stale_ink', current_ink_version: current },
      { status: 409 },
    );
  }

  const version = await appendInkOps({
    userId,
    paperId,
    pageNo,
    baseVersion: current,
    ops: body.ops,
  });
  return Response.json({ version });
}

/** The op log for a page, oldest first. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ paperId: string; page: string }> },
) {
  const { paperId, page } = await params;
  const session = await getSession();
  if (!session?.user) return Response.json({ error: 'unauthenticated' }, { status: 401 });

  const userId = session.user.id;
  const paper = await getPaper(userId, paperId);
  if (!paper) return Response.json({ error: 'forbidden' }, { status: 403 });

  const pageNo = Number(page);
  if (!Number.isInteger(pageNo) || pageNo < 1 || pageNo > 200) {
    return Response.json({ error: 'bad_request', detail: 'page out of range' }, { status: 400 });
  }

  const rows = await getInkOps(userId, paperId, pageNo);
  return Response.json({ version: rows.length ? rows[rows.length - 1].version : 0, rows });
}
