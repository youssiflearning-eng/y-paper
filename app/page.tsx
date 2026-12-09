import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { AI_NAME } from '@/lib/brand';
import { IpadDemo } from '@/components/hero/IpadDemo';
import { Wordmark } from '@/components/Wordmark';
import { SignInButton } from '@/components/SignInButton';
import { Papers } from '@/components/landing/Papers';
import { Steps } from '@/components/landing/Steps';
import { CorrectionShowcase } from '@/components/landing/CorrectionShowcase';

export const dynamic = 'force-dynamic';

/**
 * The entry screen.
 *
 * One long, light page: the bar, the hero with the live demonstration, the
 * papers, what the product does, what comes back, and the way in. It moves as
 * it is scrolled, because the browser can do that by itself.
 */
export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) redirect('/papers');

  return (
    <main className="landing">
      <div className="progress" aria-hidden="true" />
      <div className="landing__sky" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>

      <header className="lp-bar">
        <Wordmark size={26} />
        <nav className="lp-nav" aria-label="The page">
          <a href="#papers">The papers</a>
          <a href="#how-it-works">How it works</a>
          <a href="#the-correction">What comes back</a>
        </nav>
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

      <Papers />

      <Steps />

      <CorrectionShowcase />

      <section className="close">
        <div className="close__panel glass reveal">
          <Wordmark size={58} />
          <h2 className="close__title">Your next paper is one page away.</h2>
          <div className="close__cta">
            <SignInButton />
          </div>
          <p className="hero__privacy close__privacy">
            Marking sends a picture of the page to {AI_NAME}, which reads the handwriting and
            scores each part.
          </p>
        </div>
      </section>
    </main>
  );
}
