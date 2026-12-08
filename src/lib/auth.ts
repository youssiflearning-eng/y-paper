"use client";

import { useEffect, useState } from "react";
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import { auth, isFirebaseConfigured } from "./firebase";

export type AuthSession = { user: User | null; loading: boolean };

/**
 * Google sign-in only — no email/password accounts.
 *
 * The signed-in user is the identity key for all cloud data:
 * everything a student saves lives under `users/{uid}/...` in
 * Firestore, so the same account on any device loads the same data.
 */

/** Subscribes to the current user. Returns null when signed out. */
export function useAuthSession(): AuthSession {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!auth) {
      setLoading(false);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (next) => {
      setUser(next);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  return { user, loading };
}

export function useAuthUser(): User | null {
  return useAuthSession().user;
}

/** Opens the Google account picker and signs in. */
export async function signInWithGoogle(): Promise<void> {
  if (!auth || !isFirebaseConfigured) return;
  const provider = new GoogleAuthProvider();
  // Keep auth and Firestore setup separate: the user can still sign in
  // successfully if Firestore has not been created/configured yet.
  await signInWithPopup(auth, provider);
}

export async function signOutUser(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}
