'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { watchSession } from '@/lib/firebase/client';

/**
 * Keep the server's copy of the session in step with the browser's.
 *
 * The pages are rendered on the server, and the server can only know who is
 * asking if the browser leaves a token in a cookie it can read. This component
 * sits in the root layout, so the cookie is written the moment the student is
 * signed in — and again every time Firebase refreshes the token, which it does
 * about once an hour, so a long session never quietly expires.
 *
 * If the student is already signed in when the tab opens, the cookie is
 * written here and the landing page is re-rendered, so it does not offer a
 * second sign-in to somebody who already has one.
 *
 * It draws nothing.
 */
export function SessionBridge() {
  const router = useRouter();

  useEffect(
    () =>
      watchSession((user) => {
        if (user && window.location.pathname === '/') router.refresh();
      }),
    [router],
  );

  return null;
}
