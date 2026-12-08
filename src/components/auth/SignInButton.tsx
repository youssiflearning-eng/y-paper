"use client";

import Link from "next/link";
import { useState } from "react";
import { auth as copy, header } from "@/content";
import { authErrorCode, signInWithGoogle, signOutUser, useAuthSession } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase";

export function SignInButton() {
  const { user, redirectError } = useAuthSession();
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const currentError = errorCode ?? redirectError;

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden max-w-40 truncate text-sm text-burgundy/70 lg:block" title={`${copy.signedInAs} ${user.displayName ?? user.email ?? ""}`}>
          {user.displayName ?? user.email}
        </span>
        <Link href={header.appLink.href} className="btn btn-secondary btn-sm">{header.appLink.label}</Link>
        <button type="button" onClick={() => void signOutUser()} className="btn btn-ghost btn-sm">{copy.signOut}</button>
      </div>
    );
  }

  const message = currentError === "auth/unauthorized-domain"
    ? copy.unauthorizedDomain
    : currentError === "auth/popup-closed-by-user"
      ? copy.closedError
      : currentError === "auth/popup-blocked"
        ? copy.popupHelp
        : currentError === "auth/config-missing"
          ? copy.configError
          : currentError?.includes("network")
            ? copy.networkError
            : currentError
              ? copy.genericError
              : null;

  return (
    <div className="flex flex-col items-end gap-1">
      {isFirebaseConfigured ? (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            setErrorCode(null);
            try {
              await signInWithGoogle();
            } catch (error) {
              setErrorCode(authErrorCode(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          <GoogleMark />{busy ? copy.signingIn : copy.signInShort}
        </button>
      ) : (
        <Link href={header.appLink.href} className="btn btn-primary btn-sm">{header.appLink.label}</Link>
      )}
      {message ? <span role="alert" className="max-w-64 text-right text-xs font-medium text-burgundy">{message}{currentError === "auth/unauthorized-domain" && typeof window !== "undefined" ? <strong className="block">{window.location.hostname}</strong> : null}</span> : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
      <path d="M21.35 12.23c0-.7-.06-1.36-.18-2H12v3.78h5.23a4.47 4.47 0 0 1-1.94 2.94v2.45h3.14c1.84-1.7 2.92-4.2 2.92-7.17ZM12 21.75c2.63 0 4.84-.87 6.45-2.35l-3.14-2.45c-.87.58-1.98.93-3.31.93-2.55 0-4.72-1.72-5.5-4.04H3.25v2.53A9.75 9.75 0 0 0 12 21.75Zm-5.5-7.91a5.86 5.86 0 0 1 0-3.68V7.63H3.25a9.75 9.75 0 0 0 0 8.75l3.25-2.54ZM12 6.12c1.43 0 2.72.49 3.74 1.47l2.8-2.8A9.32 9.32 0 0 0 12 2.25a9.75 9.75 0 0 0-8.75 5.38L6.5 10.17C7.28 7.84 9.45 6.12 12 6.12Z" />
    </svg>
  );
}
