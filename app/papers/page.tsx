import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { PaperPicker } from '@/components/picker/PaperPicker';

export const dynamic = 'force-dynamic';

/**
 * The paper picker: subject, then year, then session, then paper. Four taps,
 * no questions asked, no search, no filters.
 */
export default async function PapersPage() {
  const session = await getSession();
  if (!session?.user) redirect('/');

  return (
    <>
      <TopBar user={{ name: session.user.name, email: session.user.email }} />
      <main className="page">
        <div className="page__head">
          <h1 className="page__title">Choose a paper</h1>
          <p className="page__sub">
            Every past paper of Biology, Physics and Chemistry. You bring the file; the page is
            yours to write on.
          </p>
        </div>
        <PaperPicker uid={session.user.id} />
      </main>
    </>
  );
}
