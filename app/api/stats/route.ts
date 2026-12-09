import { userFromRequest } from '@/lib/auth';
import { AdminUnavailableError } from '@/lib/db';
import { getQuota } from '@/lib/quota';
import { listPapers } from '@/lib/papers';
import { marksCol } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * What the dashboard needs, in one round trip.
 *
 * The student's own numbers — how many papers are open, how many pages have
 * been marked, what the marks add up to and how many pages are left today. All
 * of it is read with the service account, scoped to the caller's uid, so the
 * browser never has to read the marks collection to draw a number.
 *
 * An unconfigured deployment answers 503 and the dashboard falls back to the
 * papers list alone; it never invents a statistic.
 */
export async function GET(request: Request) {
  const user = await userFromRequest(request);
  if (!user) return Response.json({ error: 'unauthenticated' }, { status: 401 });

  try {
    const [papers, quota] = await Promise.all([listPapers(user.id), getQuota(user.id)]);

    // one count per paper, but only the page total: the mark documents
    // themselves are the correction panel's business, not the dashboard's
    let pagesMarked = 0;
    let marksAwarded = 0;
    let marksAvailable = 0;

    await Promise.all(
      papers.map(async (paper) => {
        try {
          const snapshot = await marksCol(user.id, paper.id).get();
          for (const doc of snapshot.docs) {
            const awarded = Number(doc.get('totalAwarded') ?? 0);
            const max = Number(doc.get('totalMax') ?? 0);
            if (!Number.isFinite(awarded) || !Number.isFinite(max)) continue;
            pagesMarked += 1;
            marksAwarded += awarded;
            marksAvailable += max;
          }
        } catch {
          // a paper whose marks cannot be read simply does not add to the total
        }
      }),
    );

    return Response.json(
      {
        papers: papers.length,
        pagesMarked,
        marksAwarded,
        marksAvailable,
        quota,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof AdminUnavailableError) {
      return Response.json({ error: 'not_configured' }, { status: 503 });
    }
    console.error('[stats] the read failed:', (error as Error).message);
    return Response.json({ error: 'unavailable' }, { status: 503 });
  }
}
