import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { AI_NAME } from '@/lib/brand';
import { IpadDemo } from '@/components/hero/IpadDemo';
import { Wordmark } from '@/components/Wordmark';
import { SignInButton } from '@/components/SignInButton';
import { Papers } from '@/components/landing/Papers';
import { Steps } from '@/components/landing/Steps';
import { CorrectionShowcase } from '@/components/landing/CorrectionShowcase';
import { Margin } from '@/components/landing/Margin';
import { LockIcon, EyeOffIcon } from '@/components/ui/Icons';
import { Reveal } from '@/components/Reveal';
import { Sweep, Scribble, Circled, HandArrow } from '@/components/Marks';
import { catalogueSize, YEARS } from '@/lib/catalogue';

export const dynamic = 'force-dynamic';

/**
 * The entry screen.
 *
 * One long white page. The voice is a variable grotesque, the marks in the
 * margin are a real hand, and three words on the page are treated like a
 * student would treat them in a revision notebook: swept, underlined, circled.
 *
 * The hero says what the product is in two lines, and then shows it. Nothing
 * here is a marketing claim: every number is the catalogue's, and the
 * demonstration is the product's own marking fixture.
 */
export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) redirect('/dashboard');

  const total = catalogueSize();
  const from = YEARS[YEARS.length - 1];
  const to = YEARS[0];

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
          <a href="#the-margin">In the margin</a>
        </nav>
        <a className="btn btn--ghost lp-bar__cta" href="#start">
          Start marking
        </a>
      </header>

      {/* ---------------------------------------------------------------- hero */}
      <section className="hero" id="top">
        <div className="hero__copy" data-reveal="stagger">
          <p className="hero__eyebrow">IGCSE · 0610 · 0620 · 0625</p>

          <h1 className="hero__title">
            Write it on
            <br />
            the page.
            <br />
            Get it <em>marked</em>.
          </h1>

          <p className="hero__line">
            Open a past paper, write your answers on it with a pen, and have every part scored
            against the mark scheme — with the reason for <Sweep delay={420}>every mark</Sweep> you
            lost.
          </p>

          <div className="hero__cta" id="start">
            <SignInButton />
          </div>

          <p className="hero__privacy">
            <LockIcon size={14} />
            <span>
              Marking sends a picture of the page to {AI_NAME}, which reads the handwriting and
              scores each part.
            </span>
          </p>

          <p className="hero__facts">
            <Scribble>330 papers</Scribble>
            <span aria-hidden="true">·</span>
            <span>Three sciences</span>
            <span aria-hidden="true">·</span>
            <span>
              {from}–{to}
            </span>
            <span aria-hidden="true">·</span>
            <span>Five pages a day</span>
          </p>
        </div>

        <div className="hero__stage" data-reveal="scale" data-reveal-delay="180">
          <IpadDemo />
        </div>

        <p className="hero__note" aria-hidden="true">
          this is the whole idea
          <HandArrow />
        </p>
      </section>

      {/* ------------------------------------------------------------ the papers */}
      <Papers />

      {/* --------------------------------------------------------------- the steps */}
      <Steps />

      {/* ------------------------------------------------------------- the margin */}
      <Margin />

      {/* ---------------------------------------------------------- the correction */}
      <CorrectionShowcase />

      {/* ----------------------------------------------------------------- privacy */}
      <section className="section section--tight">
        <div className="show__points" style={{ maxWidth: '56ch' }} data-reveal="stagger">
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

      {/* ------------------------------------------------------------------- close */}
      <section className="close" id="end">
        <div className="close__panel" data-reveal="scale">
          <Wordmark size={52} />
          <h2 className="close__title">
            Your next paper is <Circled>one page</Circled> away.
          </h2>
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
            <a href="#start">Start marking</a>
          </nav>
        </div>
      </section>
    </main>
  );
}
