import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { DangerZone } from '@/components/settings/DangerZone';
import { signOutAction } from '../actions';

export const dynamic = 'force-dynamic';

/** One item: delete my account and my papers. Nothing else. */
export default async function SettingsPage() {
  const session = await getSession();
  if (!session?.user) redirect('/');

  return (
    <>
      <TopBar
        user={{ name: session.user.name, email: session.user.email }}
        signOutAction={signOutAction}
      />
      <main className="page">
        <div className="page__head">
          <h1 className="page__title">Settings</h1>
        </div>
        <DangerZone />
      </main>
    </>
  );
}
