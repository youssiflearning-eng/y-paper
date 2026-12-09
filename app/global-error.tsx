'use client';

/**
 * The last page of all.
 *
 * Next.js renders this when even the error boundary could not be rendered — a
 * failure in the root layout, say. It has to draw its own `<html>`, because
 * the layout that would normally supply it is the thing that broke.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          background: '#101415',
          color: '#f6f4f4',
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
          padding: 24,
        }}
      >
        <main>
          <h1 style={{ fontSize: 28, margin: '0 0 12px' }}>Something went wrong.</h1>
          <p style={{ margin: '0 0 20px', color: '#b9c0c2' }}>
            The page could not be loaded. Try again in a moment.
          </p>
          <button
            onClick={() => reset()}
            style={{
              background: '#5D022A',
              color: '#fff',
              border: 0,
              borderRadius: 8,
              padding: '10px 18px',
              fontSize: 15,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
