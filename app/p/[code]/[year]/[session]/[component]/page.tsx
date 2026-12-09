import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { findPaper, listMarkRuns } from '@/lib/papers';
import { getQuota } from '@/lib/quota';
import { paperTitle } from '@/lib/catalogue';
import { TopBar } from '@/components/TopBar';
import { Workspace } from '@/components/workspace/Workspace';
import { BringPaper } from '@/components/workspace/BringPaper';
import { signOutAction } from '@/app/actions';
import type { MarkingSpec } from '@/lib/marking/schema';

export const dynamic = 'force-dynamic';

/**
 * The workspace: the paper, the ink, the mark button, the quota chip.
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

  const userId = auth.user.id;
  const yearNo = Number(year);
  const title = paperTitle({ code, year: yearNo, session, component });
  const paper = Number.isFinite(yearNo)
    ? await findPaper(userId, { code, year: yearNo, session, component })
    : null;

  if (!paper) {
    return (
      <>
        <TopBar
          user={{ name: auth.user.name, email: auth.user.email }}
          signOutAction={signOutAction}
          code={`${code} · ${component}`}
        />
        <main className="page">
          <div className="page__head">
            <h1 className="page__title">{title}</h1>
            <p className="page__sub">
              Bring the question paper and its mark scheme, and this page becomes yours to write on.
            </p>
          </div>
          <BringPaper
            code={code}
            year={yearNo}
            session={session}
            component={component}
          />
        </main>
      </>
    );
  }

  const runs = await listMarkRuns(userId, paper.id);
  const marks: Record<number, MarkingSpec> = {};
  for (const run of runs) {
    marks[run.page_no] = run.spec as MarkingSpec;
  }

  let quota = null;
  try {
    quota = await getQuota(userId);
  } catch (error) {
    console.error('[workspace] quota read failed:', (error as Error).message);
  }

  return (
    <>
      <TopBar
        user={{ name: auth.user.name, email: auth.user.email }}
        signOutAction={signOutAction}
        code={`${code} · ${component}`}
      />
      <Workspace
        paperId={paper.id}
        title={title}
        fileUrl={`/api/paper-file?paper=${paper.id}&kind=question`}
        marks={marks}
        ink={{}}
        inkVersion={{}}
        quota={quota}
      />
    </>
  );
}
