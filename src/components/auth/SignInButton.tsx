"use client";

import { useState } from "react";
import Link from "next/link";
import { auth as authCopy, header } from "@/content";
import { isFirebaseConfigured } from "@/lib/firebase";
import { signInWithGoogle, signOutUser, useAuthUser } from "@/lib/auth";

/**
 * Google sign-in button for the header.
 *
 * Hidden until Firebase is configured (env vars present). When signed
 * in, shows the student's name with a sign-out action — their data
 * syncs through Firestore under users/{uid}/... on any device.
 */
export function SignInButton() {
  const user = useAuthUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  if (!isFirebaseConfigured) return null;

  if (user) {
    const name = user.displayName ?? user.email ?? "";
    return (
      <span className="flex items-center gap-2">
        <Link href={header.appLink.href} className="btn btn-secondary btn-sm md:hidden">
          {header.appLink.label}
        </Link>
        <span
          className="hidden max-w-40 truncate text-sm font-medium text-burgundy/70 lg:inline"
          title={`${authCopy.signedInAs} ${name}`}
        >
          {name}
        </span>
        <button
          type="button"
          onClick={() => void signOutUser()}
          className="btn btn-ghost btn-sm"
        >
          {authCopy.signOut}
        </button>
      </span>
    );
  }

  return (
    <span className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          try {
            await signInWithGoogle();
          } catch {
            setError(true);
          } finally {
            setBusy(false);
          }
        }}
        className="btn btn-secondary btn-sm"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4 shrink-0"
          fill="none"
        >
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
          <text
            x="12"
            y="16.5"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="currentColor"
            fontFamily="Inter, sans-serif"
          >
            G
          </text>
        </svg>
        <span className="hidden sm:inline">{authCopy.signIn}</span>
        <span className="sm:hidden">{authCopy.signInShort}</span>
      </button>
      {error ? (
        <span role="alert" className="text-xs font-medium text-burgundy">
          {authCopy.error}
        </span>
      ) : null}
    </span>
  );
}
