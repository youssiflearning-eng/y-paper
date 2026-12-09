import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { paperKey, paperTitle } from '@/lib/catalogue';
import { TopBar } from '@/components/TopBar';
import { Workspace } from '@/components/workspace/Workspace';

export const dynamic = 'force-dynamic';

/**
 * The workspace: the paper, the ink, the mark button, the quota chip, and the
 * correction on the right.
 *
 * Below 768px the bar's wordmark is replaced by the paper's component code, so a
 * student can see which paper he is in without a menu.
 */
export default async function WorkspacePage({
  params,
}: {
  params: Promise<{ code: string; year: string; session: string; component: string }>;
}) {
  const { code, year, session, component } = await params;
  const auth = await getSession();
  if (!auth?.user) redirect('/');

  const yearNo = Number(year);
  const title = paperTitle({
    code,
    year: yearNo,
    session: session as 'march-june' | 'october-november',
    component,
  });
  const paperId = paperKey({
    code,
    year: yearNo,
    session: session as 'march-june' | 'october-november',
    component,
  });

  return (
    <>
      <TopBar
        user={{
          name: auth.user.name,
          email: auth.user.email,
          picture: auth.user.picture,
        }}
        code={`${code} · ${component}`}
      />
      <Workspace
        uid={auth.user.id}
        paperId={paperId}
        title={title}
        code={code}
        year={yearNo}
        session={session}
        component={component}
      />
    </>
  );
}
