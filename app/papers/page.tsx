import { Suspense } from 'react';
import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { TopBar } from '@/components/TopBar';
import { PaperPicker } from '@/components/picker/PaperPicker';
import { SignInButton } from '@/components/SignInButton';
import {
  LEVELS,
  SESSIONS,
  YEARS,
  catalogueSize,
  perYear,
  subjectsOfLevel,
} from '@/lib/catalogue';
import { ArrowRightIcon, LockIcon } from '@/components/ui/Icons';

export const dynamic = 'force-dynamic';

/** The series a component is sat in, short enough not to wrap a card. */
function shortSession(slug: 'march-june' | 'october-november'): string {
  return slug === 'october-november' ? 'Oct/Nov only' : 'Mar/Jun only';
}

/**
 * The picker: subject, then year, then session, then paper.
 *
 * It is reachable without signing in, because a student should be able to see
 * exactly what is inside the catalogue before he hands over an account. The
 * subjects and their papers are shown; opening one asks for the sign-in, and
 * the sign-in comes back to this page.
 */
export default async function PapersPage() {
  const session = await getSession();
  const signedIn = Boolean(session?.user);
  const total = catalogueSize();
  const from = YEARS[YEARS.length - 1];
  const to = YEARS[0];

  return (
    <>
      {signedIn && session?.user ? (
        <TopBar
          user={{
            name: session.user.name,
            email: session.user.email,
            picture: session.user.picture,
          }}
          active="papers"
        />
      ) : (
        <header className="lp-bar">
          <a className="lp-bar__brand" href="/" aria-label="y-Paper, the front page">
            <span className="wordmark">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/wordmark.png" alt="y-Paper" height={24} width={61} />
            </span>
          </a>
          <nav className="lp-nav" aria-label="The page">
            {/* a plain anchor, because a client prefetch of "/#papers" asks the
                server for "/?_rsc=..." and Next answers it as a miss */}
            <a href="/#papers">The papers</a>
            <a href="/#how-it-works">How it works</a>
          </nav>
          <a className="btn btn--ghost lp-bar__cta" href="/#start">
            Get started
          </a>
        </header>
      )}

      <main className="page" id="main">
        {signedIn ? (
          <Link className="page__back" href="/dashboard">
            ← Dashboard
          </Link>
        ) : (
          <a className="page__back" href="/">
            ← Back to the front page
          </a>
        )}

        <div className="page__head">
          <p className="page__eyebrow">The catalogue</p>
          <h1 className="page__title">
            {signedIn ? 'Choose a paper' : 'Every paper, before you sign in.'}
          </h1>
          <p className="page__sub">
            {total} papers: A Level and IGCSE, Biology, Chemistry and Physics, {from}–{to}, both
            series. You bring the file; the page becomes yours to write on.
          </p>
        </div>

        {signedIn && session?.user ? (
          <Suspense fallback={<p className="notice">Opening the catalogue…</p>}>
            <PaperPicker uid={session.user.id} />
          </Suspense>
        ) : (
          <>
            <div className="gate">
              <div className="gate__body">
                <span className="gate__mark" aria-hidden="true">
                  <LockIcon size={17} />
                </span>
                <div>
                  <b>Sign in to open a paper.</b>
                  <p>
                    Your papers, your ink and your corrections live in your own account. Five pages
                    a day, and a page that fails to mark costs nothing.
                  </p>
                </div>
              </div>
              <SignInButton next="/papers" />
            </div>

            {LEVELS.map((level) => (
              <div className="paperset" key={level.slug}>
                <div className="paperset__head">
                  <h2 className="paperset__name">{level.name}</h2>
                  <span className="paperset__note">{level.note}</span>
                </div>
                <div className="papers papers--three">
                  {subjectsOfLevel(level.slug).map((subject) => (
                    <article className="paper" key={subject.slug}>
                      <div className="paper__top">
                        <span className="paper__code">{subject.code}</span>
                        <span className="paper__level">{level.short}</span>
                      </div>
                      <h3 className="paper__name">{subject.name}</h3>
                      <p className="paper__blurb">{subject.blurb}</p>

                      <ul className="paper__list">
                        {subject.components.map((component) => (
                          <li key={component.slug}>
                            <span>{component.short}</span>
                            <span className="paper__list-meta">
                              {component.marks} marks
                              {component.sessions ? ` · ${shortSession(component.sessions[0])}` : ''}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="paper__stats">
                        <span className="paper__stat">
                          <b>{perYear(subject.code)}</b>
                          <span>papers a year</span>
                        </span>
                        <span className="paper__stat">
                          <b>{YEARS.length}</b>
                          <span>years</span>
                        </span>
                      </div>

                      <a className="paper__go" href="#start">
                        Sign in to open one
                        <ArrowRightIcon size={15} />
                      </a>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </main>
    </>
  );
}
