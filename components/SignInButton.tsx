'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GoogleMark } from '@/components/GoogleMark';
import { prepareAuth, signInWithGoogle, writeSessionCookie } from '@/lib/firebase/client';

/**
 * Google, and only Google.
 *
 * The sign-in happens in the browser through Firebase Auth: the password never
 * reaches our server, because our server never sees it. When it succeeds the
 * student lands on the picker.
 */
export function SignInButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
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
