import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { Dashboard } from '@/components/dashboard/Dashboard';
import { listPapers } from '@/lib/papers';
import type { PaperMeta } from '@/lib/firebase/store';

export const dynamic = 'force-dynamic';

/**
 * The dashboard.
 *
 * Read on the server with the service account so the first paint already has
 * the student's papers in it — no empty flash, no second round trip. If the
 * deployment has no service account yet, the list is simply empty and the
 * dashboard says so; it never fails the page.
 */
export default async function DashboardPage() {
  const session = await getSession();
  if (!session?.user) redirect('/');

  let papers: { id: string; meta: PaperMeta }[] = [];
  try {
    const rows = await listPapers(session.user.id);
    papers = rows.map((row) => ({
      id: row.id,
      meta: {
        code: row.code,
        year: row.year,
        session: row.session,
        component: row.component,
        title: row.title,
        sourcePath: row.sourcePath,
        markSchemeText: row.markSchemeText,
        markSchemeVersion: row.markSchemeVersion,
        pageCount: row.pageCount,
      },
    }));
  } catch {
    // not configured, or Firestore is unreachable: the dashboard still draws
    papers = [];
  }

  return (
    <>
      <TopBar
        user={{
          name: session.user.name,
          email: session.user.email,
          picture: session.user.picture,
        }}
        active="dashboard"
      />
      <main id="main">
        <Dashboard name={session.user.name} papers={papers} />
      </main>
    </>
  );
}
