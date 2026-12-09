import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { IpadDemo } from '@/components/hero/IpadDemo';
import { Wordmark } from '@/components/Wordmark';
import { SignInButton } from '@/components/SignInButton';

export const dynamic = 'force-dynamic';

/**
 * The entry screen: the wordmark, one line, the demonstration, one button, and
 * the privacy sentence. Nothing else — no cost table, no proof strip, no subject
 * showcase, no how-it-works, no footer columns.
 */
export default async function LandingPage() {
  const session = await getSession();
  if (session?.user) redirect('/papers');

  return (
    <main className="hero">
      <div className="hero__copy">
        <Wordmark size={56} />
        <p className="hero__line">
          Choose a paper, write your answers on the page, and have it marked page by page.
        </p>
        <div className="hero__cta">
          <SignInButton />
          <p className="hero__privacy">
            Marking sends a picture of the page to Y-Paper AI. A third-party AI service reads the
            handwriting and scores each part.
          </p>
        </div>
      </div>

      <div className="hero__stage">
        <IpadDemo />
      </div>
    </main>
  );
}
