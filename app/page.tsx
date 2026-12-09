import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { AI_NAME } from '@/lib/brand';
import { IpadDemo } from '@/components/hero/IpadDemo';
import { Wordmark } from '@/components/Wordmark';
import { SignInButton } from '@/components/SignInButton';
import { Steps } from '@/components/landing/Steps';
import { CorrectionShowcase } from '@/components/landing/CorrectionShowcase';

export const dynamic = 'force-dynamic';

/**
 * The entry screen.
 *
 * One long, light page: the wordmark, one line, the demonstration on a
 * tablet, the way in — and then what the product actually does, and what comes
 * back. It moves as it is scrolled, because the browser can do that by itself.
 */
export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) redirect('/papers');

  return (
    <main className="landing">
      <div className="progress" aria-hidden="true" />

      <header className="lp-bar">
        <Wordmark size={26} />
        <SignInButton />
      </header>

      <section className="hero">
        <div className="hero__copy drift--up">
          <p className="hero__eyebrow">Mark a paper, page by page</p>
          <h1 className="hero__title">
            Write it on
            <br />
            the page.
            <br />
            Get it <em>marked</em>.
          </h1>
          <p className="hero__line">
            Choose a paper, write your answers on the page, and have it marked page by page.
          </p>
          <div className="hero__cta">
            <SignInButton />
            <p className="hero__privacy">
              Marking sends a picture of the page to {AI_NAME}, which reads the handwriting and
              scores each part.
            </p>
          </div>
        </div>

        <div className="hero__stage drift">
          <IpadDemo />
        </div>

        <p className="hero__scroll" aria-hidden="true">
          Scroll
          <i />
        </p>
      </section>

      <section className="strip reveal reveal--fade">
        <p className="strip__label">Cambridge papers</p>
        <ul className="strip__list">
          <li>Biology</li>
          <li>Chemistry</li>
          <li>Physics</li>
        </ul>
        <p className="strip__note">Every year of the current syllabus, both sessions.</p>
      </section>

      <Steps />

      <CorrectionShowcase />

      <section className="close reveal">
        <Wordmark size={64} />
        <h2 className="close__title">Your next paper is one page away.</h2>
        <div className="close__cta">
          <SignInButton />
        </div>
        <p className="hero__privacy close__privacy">
          Marking sends a picture of the page to {AI_NAME}, which reads the handwriting and
          scores each part.
        </p>
      </section>
    </main>
  );
}
