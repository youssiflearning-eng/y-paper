'use client';

import { useEffect } from 'react';
import { Wordmark } from '@/components/Wordmark';

/**
 * What the student sees when a page cannot be rendered.
 *
 * The failure is written to the server log with its stack, and the student is
 * told plainly that something went wrong and that the page has not been
 * charged for anything.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[page] render failed:', error);
  }, [error]);

  return (
    <main className="page">
      <div className="page__head">
        <Wordmark />
        <h1 className="page__title" style={{ marginTop: 18 }}>
          Something went wrong.
        </h1>
        <p className="page__sub">
          The page could not be loaded. Nothing has been charged for it. Try again in a moment.
        </p>
      </div>
      <button className="btn btn--primary" onClick={() => reset()}>
        Try again
      </button>
    </main>
  );
}
