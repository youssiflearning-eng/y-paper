'use client';

import { useEffect, useRef, useState } from 'react';
import { GoogleMark } from '@/components/GoogleMark';
import { ArrowRightIcon } from '@/components/ui/Icons';
import {
  completeRedirectSignIn,
  prepareAuth,
  signInWithGoogle,
  writeSessionCookie,
} from '@/lib/firebase/client';

/**
 * Google, and only Google.
 *
 * The sign-in happens in the browser through Firebase Auth: the password never
 * reaches our server, because our server never sees it.
 *
 * Where the student lands matters. A popup can resolve *after* the redirect has
 * been asked for, and `router.push` alone can then be undone by the server
 * component still rendering the old page — which is exactly what "it signs me
 * in but I have to refresh" is. So the move is a full document navigation, made
 * only once the session cookie is on the browser. The next request carries the
 * cookie, the server sees a session on its first try, and the dashboard is the
 * first thing painted. No refresh, no flicker, no half-signed-in state.
 */

/**
 * What the student is told, by cause.
 *
 * A closed window is not a failure: the student closed Google's window on
 * purpose, so it is said plainly and no red error is shown. Everything else — a
 * blocked popup, a domain that is not on the authorised list, a provider that is
 * switched off, a network that is down — is a real failure, and the message says
 * which, so the student knows whether to try again or to wait.
 *
 * The code is never shown, and no provider is named.
 */
function messageFor(code: string): string | null {
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site, then try again.';
    case 'auth/unauthorized-domain':
      return 'This site is not on the list of allowed sign-in places yet. Please tell us.';
    case 'auth/operation-not-allowed':
      return 'Signing in with Google is not switched on yet. Please tell us.';
    case 'auth/network-request-failed':
    case 'auth/internal-error':
    case 'auth/timeout':
      return 'We could not reach Google just now. Check your connection and try again.';
    default:
      return 'Sign-in did not complete. Please try again.';
  }
}

interface Props {
  /** The sentence under the button. Absent means the landing copy. */
  label?: string;
  /** Where to go when the sign-in lands. */
  next?: string;
}

export function SignInButton({ label, next = '/dashboard' }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const warmed = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /*
   * The return leg of a redirect sign-in.
   *
   * On an ordinary page load there is nothing waiting and this resolves to
   * null at once. On the load that comes back from Google it holds the
   * student, and the same finish line as a popup applies: the cookie first,
   * then a document navigation, so the server sees the session on its first
   * request.
   */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const user = await completeRedirectSignIn();
      if (!user || cancelled) return;
      setBusy(true);
      await writeSessionCookie(user);
      if (!cancelled) window.location.assign(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [next]);

  // The work starts before the click: the Firebase app, the persistence and
  // the auth instance are prepared while the browser is idle.
  useEffect(() => {
    let cancelled = false;
    const warm = () => {
      if (cancelled || warmed.current) return;
      warmed.current = true;
      void prepareAuth().catch(() => undefined);
    };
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
      // null means the popup was blocked and the page is already on its way to
      // Google; the redirect comes back through the effect above
      if (!user) return;
      // The cookie is what the server reads, and it is written — and awaited —
      // before anything navigates. This is the fix for the stale page.
      await writeSessionCookie(user);
      if (!mounted.current) return;
      // A client-side push is served from the router's cache, which still
      // holds the signed-out landing page, and the student then has to reload
      // to see the app. A document navigation asks the server again, carrying
      // the cookie, so the first page painted is the dashboard.
      window.location.assign(next);
    } catch (cause) {
      const message = messageFor((cause as { code?: string })?.code ?? '');
      if (mounted.current) {
        setError(message);
        setBusy(false);
      }
    }
  };

  return (
    <div className="signin">
      <button
        type="button"
        className="btn btn--google"
        onClick={signIn}
        disabled={busy}
        aria-busy={busy}
      >
        <span className="g-mark">
          <GoogleMark size={19} />
        </span>
        <span className="btn__label">{busy ? 'Opening Google…' : 'Continue with Google'}</span>
        <span className="btn__arrow" aria-hidden="true">
          <ArrowRightIcon size={16} />
        </span>
      </button>
      {error ? (
        <p className="notice notice--err" role="alert" style={{ maxWidth: 360 }}>
          {error}
        </p>
      ) : null}
      {label ? <p className="fineprint">{label}</p> : null}
    </div>
  );
}
