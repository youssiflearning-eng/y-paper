import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { DangerZone } from '@/components/settings/DangerZone';

export const dynamic = 'force-dynamic';

/** One item: delete my account and my papers. Nothing else. */
export default async function SettingsPage() {
  const session = await getSession();
  if (!session?.user) redirect('/');

  return (
    <>
      <TopBar
        user={{
          name: session.user.name,
          email: session.user.email,
          picture: session.user.picture,
        }}
        active="settings"
      />
      <main className="page" id="main">
        <a className="page__back" href="/dashboard">
          ← Dashboard
        </a>
        <div className="page__head">
          <p className="page__eyebrow">Your account</p>
          <h1 className="page__title">Settings</h1>
          <p className="page__sub">
            Signed in as {session.user.email ?? 'your Google account'}. Your papers, your ink and
            your corrections are yours; this page is where you take them away.
          </p>
        </div>
        <DangerZone uid={session.user.id} />
      </main>
    </>
  );
}
