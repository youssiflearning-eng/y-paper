import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { listPapers } from '@/lib/papers';
import { TopBar } from '@/components/TopBar';
import { PaperPicker } from '@/components/picker/PaperPicker';
import { signOutAction } from '../actions';

export const dynamic = 'force-dynamic';

/**
 * The paper picker: subject, then year, then session, then paper. Four taps,
 * no questions asked, no search, no filters.
 */
export default async function PapersPage() {
  const session = await getSession();
  if (!session?.user) redirect('/');

  let mine: { code: string; year: number; session: string; component: string }[] = [];
  try {
    mine = (await listPapers(session.user.id)).map((paper) => ({
      code: paper.code,
      year: paper.year,
      session: paper.session,
      component: paper.component,
    }));
  } catch (error) {
    console.error('[papers] could not list the papers:', (error as Error).message);
  }

  return (
    <>
      <TopBar
        user={{ name: session.user.name, email: session.user.email }}
        signOutAction={signOutAction}
      />
      <main className="page">
        <div className="page__head">
          <h1 className="page__title">Choose a paper</h1>
          <p className="page__sub">
            Pick the paper you are working on. You bring the file; the page is yours to write on.
          </p>
        </div>
        <PaperPicker mine={mine} />
      </main>
    </>
  );
}
