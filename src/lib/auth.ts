"use client";

import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "./firebase";

export type AuthSession = {
  user: User | null;
  loading: boolean;
  redirectError: string | null;
};

export function authErrorCode(error: unknown): string {
  return (error as { code?: string } | null)?.code ?? "auth/unknown";
}

/** Keep session state in Firebase Auth's persistent browser storage. */
export function useAuthSession(): AuthSession {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [redirectError, setRedirectError] = useState<string | null>(null);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }

    const startupTimer = window.setTimeout(() => {
      setRedirectError("auth/timeout");
      setLoading(false);
    }, 10_000);
    const unsubscribe = onAuthStateChanged(
      auth,
      (next) => {
        window.clearTimeout(startupTimer);
        setUser(next);
        setRedirectError((current) => next || current === "auth/timeout" ? null : current);
        setLoading(false);
      },
      (error) => {
        window.clearTimeout(startupTimer);
        setRedirectError(authErrorCode(error));
        setLoading(false);
      },
    );

    void getRedirectResult(auth).catch((error: unknown) => {
      window.clearTimeout(startupTimer);
      setRedirectError(authErrorCode(error));
      setLoading(false);
    });

    return () => {
      window.clearTimeout(startupTimer);
      unsubscribe();
    };
  }, []);

  return { user, loading, redirectError };
}

export function useAuthUser(): User | null {
  return useAuthSession().user;
}

/** Google provider only; use redirect on phones and as a popup fallback. */
export async function signInWithGoogle(): Promise<void> {
  if (!auth || !isFirebaseConfigured) {
    throw Object.assign(new Error("Firebase config missing"), { code: "auth/config-missing" });
  }

  await setPersistence(auth, browserLocalPersistence);
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });

  const isSmallScreen = typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches;
  if (isSmallScreen) {
    await signInWithRedirect(auth, provider);
    return;
  }

  try {
    await signInWithPopup(auth, provider);
  } catch (error) {
    const code = authErrorCode(error);
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(auth, provider);
      return;
    }
    throw error;
  }
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}
