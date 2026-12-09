'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { GoogleMark } from '@/components/GoogleMark';
import { prepareAuth, signInWithGoogle, writeSessionCookie } from '@/lib/firebase/client';

/**
 * Google, and only Google.
 *
 * The sign-in happens in the browser through Firebase Auth: the password never
 * reaches our server, because our server never sees it. When it succeeds the
 * student lands on the picker.
 *
 * The button is fast because the work starts before the click: as soon as this
 * button is on the page, the Firebase app and its sign-in storage are prepared
 * in the browser's idle time. By the time a student has read the headline and
 * reached the button, the only thing left to do is open Google's window.
 */
export function SignInButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const warmed = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const warm = () => {
      if (cancelled || warmed.current) return;
      warmed.current = true;
      void prepareAuth().catch(() => undefined);
    };

    // The browser tells us when it has nothing better to do.
    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(warm, { timeout: 1500 })
      : window.setTimeout(warm, 250);

    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else window.clearTimeout(idle);
    };
  }, []);

  const signIn = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await prepareAuth();
      const user = await signInWithGoogle();
      // the cookie is what the server reads, so it is written before the move
      await writeSessionCookie(user);
      router.push('/papers');
      router.refresh();
    } catch {
      setError('Sign-in did not complete. Please try again.');
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className="btn btn--google" onClick={signIn} disabled={busy}>
        <GoogleMark />
        {busy ? 'Opening Google…' : 'Continue with Google'}
      </button>
      {error ? (
        <p className="notice notice--err" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
