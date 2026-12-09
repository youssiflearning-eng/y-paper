import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { AI_NAME } from '@/lib/brand';
import { IpadDemo } from '@/components/hero/IpadDemo';
import { Wordmark } from '@/components/Wordmark';
import { SignInButton } from '@/components/SignInButton';
import { Papers } from '@/components/landing/Papers';
import { Steps } from '@/components/landing/Steps';
import { CorrectionShowcase } from '@/components/landing/CorrectionShowcase';
import { LockIcon, EyeOffIcon } from '@/components/ui/Icons';
import { Reveal } from '@/components/Reveal';

export const dynamic = 'force-dynamic';

/**
 * The entry screen.
 *
 * One long white page: a bar that spans the whole width, the hero with the live
 * demonstration, the catalogue, how it works, what comes back, and the way in.
 */
export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) redirect('/dashboard');

  return (
    <main className="landing" id="main">
      <div className="progress" aria-hidden="true" />
      <Reveal />
      <div className="landing__sky" aria-hidden="true" />

      <header className="lp-bar">
        <a className="lp-bar__brand" href="#top" aria-label="y-Paper, back to the top">
          <Wordmark size={26} />
        </a>
        <nav className="lp-nav" aria-label="The page">
          <a href="#papers">The papers</a>
          <a href="#how-it-works">How it works</a>
          <a href="#the-correction">What comes back</a>
        </nav>
        <a className="btn btn--ghost lp-bar__cta" href="#start">
          Get started
        </a>
      </header>

      <section className="hero" id="top">
        <div className="hero__copy" data-reveal="stagger">
          <p className="hero__eyebrow">Cambridge · A Level and IGCSE</p>
          <h1 className="hero__title">
            Write it on the page.
            <br />
            Get it <em>marked</em>.
          </h1>
          <p className="hero__line">
            Open a past paper, write your answers on it with a pen, and have every part scored
            against the mark scheme — with the reason for every mark you lost.
          </p>
          <div className="hero__cta" id="start">
            <SignInButton />
            <p className="hero__privacy">
              <LockIcon size={14} />
              <span>
                Marking sends a picture of the page to {AI_NAME}, which reads the handwriting and
                scores each part.
              </span>
            </p>
          </div>
        </div>

        <div className="hero__stage drift" data-reveal="scale" data-reveal-delay="180">
          <IpadDemo />
        </div>
      </section>

      <Papers />

      <Steps />

      <CorrectionShowcase />

      <section className="section section--tight">
        <div className="show__points" style={{ maxWidth: '52ch' }} data-reveal="stagger">
          <div className="show__point">
            <span className="show__mark">
              <LockIcon size={16} />
            </span>
            <span>
              <b>Your paper is yours.</b>
              <span>
                The file you bring, the ink you write and the correction you get live in your own
                account. Nobody else can read them, and the rules say so rather than a promise.
              </span>
            </span>
          </div>
          <div className="show__point">
            <span className="show__mark">
              <EyeOffIcon size={16} />
            </span>
            <span>
              <b>No page is kept by the model.</b>
              <span>
                The picture of a page exists for the length of one marking and is never stored as a
                picture. The marks and the words come back to you.
              </span>
            </span>
          </div>
        </div>
      </section>

      <section className="close" id="end">
        <div className="close__panel reveal">
          <Wordmark size={52} />
          <h2 className="close__title">Your next paper is one page away.</h2>
          <div className="close__cta">
            <SignInButton />
            <p className="hero__privacy close__privacy">
              <LockIcon size={14} />
              <span>Five pages a day. A page that fails costs nothing.</span>
            </p>
          </div>
        </div>

        <div className="close__foot">
          <span>© {new Date().getFullYear()} y-Paper</span>
          <nav aria-label="The small print">
            <a href="#papers">The papers</a>
            <a href="#how-it-works">How it works</a>
            <a href="#start">Get started</a>
          </nav>
        </div>
      </section>
    </main>
  );
}
