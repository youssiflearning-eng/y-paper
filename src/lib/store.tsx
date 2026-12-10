"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User as FirebaseUser,
} from "firebase/auth";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { firebaseConfigured, firebaseMissing, getDb, getFbAuth } from "./firebase";
import { isOwnerEmail, OWNER_PAYS } from "./owner";
import type { MarkResult } from "./marking";

export type Stroke = {
  q: number;
  w: number;
  points: { x: number; y: number; p: number }[];
  /**
   * A typed answer instead of a drawn one. It is anchored at points[0] and
   * drawn in the same handwriting as the pen, at one fixed size, so a laptop
   * answer and a written one look like the same page in the marking image.
   */
  t?: { text: string; size: number };
};

export type MarkedRecord = {
  id: string;
  paperId: string;
  page: number;
  result: MarkResult;
  createdAt: number;
};

export type LedgerRow = { id: string; at: number; label: string; delta: number };

export type User = { name: string; email: string; photoURL: string | null };

type Credits = { remaining: number; resetAt: number; ledger: LedgerRow[] };

type ContinueRef = { paperId: string; page: number; at: number } | null;

type Store = {
  ready: boolean;
  user: User | null;
  uid: string | null;
  configured: boolean;
  missing: string[];
  authBusy: boolean;
  authError: string | null;
  cloudError: string | null;
  signIn: () => Promise<boolean>;
  signOut: () => Promise<void>;
  credits: Credits;
  creditsLeft: number;
  /** signed in as the account that owns the site: no daily limit, plus /admin */
  isOwner: boolean;
  unlimited: boolean;
  /** the Firebase token the server checks, refreshed on every request */
  getIdToken: (force?: boolean) => Promise<string | null>;
  applyCredits: (remaining: number) => void;
  syncCredits: (remaining: number) => Promise<void>;
  nextResetAt: number;
  resetLabel: string;
  countdownLabel: string;
  spendCredit: (label: string) => Promise<boolean>;
  ink: Record<string, Stroke[]>;
  getInk: (paperId: string, page: number) => Stroke[];
  saveInk: (paperId: string, page: number, strokes: Stroke[]) => void;
  inkSaving: boolean;
  marked: MarkedRecord[];
  getMarked: (paperId: string, page: number) => MarkedRecord | undefined;
  addMarked: (record: MarkedRecord) => Promise<void>;
  continueReading: ContinueRef;
  setContinue: (ref: { paperId: string; page: number }) => void;
  sessionSeen: boolean;
  markSessionSeen: () => void;
};

const Ctx = createContext<Store | null>(null);

const DAILY = 5;
const pageKey = (paperId: string, page: number) => `${paperId}__${page}`;

function midnightAfter(now = new Date()): number {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0).getTime();
}

function freshCredits(resetAt = midnightAfter()): Credits {
  return {
    remaining: DAILY,
    resetAt,
    ledger: [{ id: `fresh-${resetAt}`, at: resetAt - 86_400_000, label: "Fresh credits", delta: DAILY }],
  };
}

/** Credits come back at 00:00 local, and unused ones do not carry over. */
function rollOver(c: Credits, now = Date.now()): Credits {
  if (now < c.resetAt) return c;
  const resetAt = midnightAfter(new Date(now));
  return {
    remaining: DAILY,
    resetAt,
    ledger: [{ id: `fresh-${resetAt}`, at: c.resetAt, label: "Fresh credits", delta: DAILY }, ...c.ledger].slice(0, 40),
  };
}

function readCredits(raw: unknown): Credits {
  const c = (raw ?? {}) as Partial<Credits>;
  return rollOver({
    remaining: typeof c.remaining === "number" ? c.remaining : DAILY,
    resetAt: typeof c.resetAt === "number" ? c.resetAt : midnightAfter(),
    ledger: Array.isArray(c.ledger) ? (c.ledger as LedgerRow[]).slice(0, 40) : freshCredits().ledger,
  });
}

/** Popup sign-in fails in some browsers (third-party storage blocked, or the
 *  window is closed before it can answer). Those cases fall back to a full page
 *  redirect, which always works because it is a first-party navigation. */
const REDIRECT_FALLBACK = new Set([
  "auth/popup-blocked",
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/operation-not-supported-in-this-environment",
  "auth/web-storage-unsupported",
  "auth/operation-not-allowed",
]);

function codeOf(err: unknown): string {
  return typeof err === "object" && err && "code" in err ? String((err as { code: string }).code) : "";
}

function friendlierAuthError(code: string): string {
  const host = typeof window !== "undefined" ? window.location.hostname : "this address";
  switch (code) {
    case "auth/popup-blocked":
      return "Your browser blocked the sign-in window. Allow pop-ups for this site and press the button again.";
    case "auth/popup-closed-by-user":
    case "auth/cancelled-popup-request":
      return "The sign-in window closed before you finished. Press it again when you are ready.";
    case "auth/unauthorized-domain":
      return `Firebase still lists ${host} as unauthorised. Check Authentication → Settings → Authorised domains for exactly "${host}" (no https://, no trailing slash), then try again.`;
    case "auth/operation-not-allowed":
    case "auth/admin-restricted-operation":
      return "Google sign-in is not switched on in the Firebase console yet. Turn it on in Authentication → Sign-in method → Google.";
    case "auth/invalid-api-key":
    case "auth/api-key-not-valid.-please-pass-a-valid-api-key.":
    case "auth/api-key-not-valid":
      return "Firebase rejected the web API key in this build. Check NEXT_PUBLIC_FIREBASE_API_KEY belongs to the y-papers web app, then redeploy.";
    case "auth/network-request-failed":
      return "The network blocked the sign-in request. Check your connection and try again.";
    default:
      return "Sign-in did not complete. Try again in a moment.";
  }
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [credits, setCredits] = useState<Credits>(() => freshCredits());
  const [ink, setInk] = useState<Record<string, Stroke[]>>({});
  const [marked, setMarked] = useState<MarkedRecord[]>([]);
  const [continueReading, setContinueReading] = useState<ContinueRef>(null);
  const [sessionSeen, setSessionSeen] = useState(false);
  const [inkSaving, setInkSaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pending = useRef<Record<string, Stroke[]>>({});

  const uid = fbUser?.uid ?? null;

  // --- auth -------------------------------------------------------------
  useEffect(() => {
    const auth = getFbAuth();
    if (!auth) {
      setReady(true);
      return;
    }
    // a redirect sign-in coming back from Google
    getRedirectResult(auth)
      .catch((err) => setAuthError(friendlierAuthError(codeOf(err))))
      .finally(() => undefined);

    const stop = onAuthStateChanged(
      auth,
      (u) => {
        setFbUser(u);
        setReady(true);
      },
      () => {
        setAuthError("The sign-in service could not be reached. Check your connection and reload.");
        setReady(true);
      },
    );
    return () => stop();
  }, []);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // --- the person's own document ---------------------------------------
  useEffect(() => {
    const db = getDb();
    if (!db || !uid) return;
    let stopUser: Unsubscribe | undefined;
    let stopInk: Unsubscribe | undefined;
    let stopMarked: Unsubscribe | undefined;

    const userRef = doc(db, "users", uid);

    // first run for an account: open the ledger with today's five
    void (async () => {
      try {
        await setDoc(
          userRef,
          {
            name: fbUser?.displayName ?? "",
            email: fbUser?.email ?? "",
            photoURL: fbUser?.photoURL ?? null,
            credits: freshCredits(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch {
        /* rules or network: the snapshot below reports it */
      }
    })();

    stopUser = onSnapshot(
      userRef,
      (snap) => {
        const data = snap.data();
        setCloudError(null);
        if (data?.credits) setCredits(readCredits(data.credits));
        if (data?.continue) setContinueReading(data.continue as ContinueRef);
        if (typeof data?.sessionSeen === "boolean") setSessionSeen(data.sessionSeen as boolean);
      },
      (err) => setCloudError(err.message),
    );

    stopInk = onSnapshot(
      query(collection(db, "users", uid, "ink"), orderBy("updatedAt", "desc"), limit(300)),
      (snap) => {
        const next: Record<string, Stroke[]> = {};
        snap.forEach((d) => {
          const data = d.data() as { paperId?: string; page?: number; strokes?: Stroke[] };
          if (data.paperId && typeof data.page === "number") {
            next[`${data.paperId}:${data.page}`] = data.strokes ?? [];
          }
        });
        // keep anything still queued locally so a debounce is never lost
        setInk((prev) => ({ ...prev, ...next }));
      },
      (err) => setCloudError(err.message),
    );

    stopMarked = onSnapshot(
      query(collection(db, "users", uid, "marked"), orderBy("createdAt", "desc"), limit(120)),
      (snap) => {
        const rows: MarkedRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as Omit<MarkedRecord, "id">;
          rows.push({ id: d.id, ...data });
        });
        setMarked(rows);
      },
      (err) => setCloudError(err.message),
    );

    return () => {
      stopUser?.();
      stopInk?.();
      stopMarked?.();
    };
  }, [uid, fbUser?.displayName, fbUser?.email, fbUser?.photoURL]);

  // --- auth actions -----------------------------------------------------
  const signIn = useCallback(async () => {
    const auth = getFbAuth();
    setAuthBusy(true);
    if (!auth) {
      setAuthError("not-configured");
      setAuthBusy(false);
      return false;
    }
    setAuthError(null);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });

    try {
      await signInWithPopup(auth, provider);
      return true;
    } catch (err) {
      const code = codeOf(err);
      if (REDIRECT_FALLBACK.has(code)) {
        // the popup route is blocked here: go there properly instead
        try {
          await signInWithRedirect(auth, provider);
          return true;
        } catch (second) {
          setAuthError(friendlierAuthError(codeOf(second)));
          return false;
        }
      }
      setAuthError(friendlierAuthError(code));
      return false;
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    const auth = getFbAuth();
    setInk({});
    setMarked([]);
    setCredits(freshCredits());
    setContinueReading(null);
    setSessionSeen(false);
    if (auth) await fbSignOut(auth);
    setFbUser(null);
  }, []);

  // --- credits ----------------------------------------------------------
  const spendCredit = useCallback(
    async (label: string) => {
      // the owner account has no daily limit unless the site charges everyone
      if (isOwnerEmail(fbUser?.email) && !OWNER_PAYS) return true;
      const db = getDb();
      if (!db || !uid) return false;
      const userRef = doc(db, "users", uid);
      try {
        return await runTransaction(db, async (tx) => {
          const snap = await tx.get(userRef);
          const current = readCredits(snap.data()?.credits);
          if (current.remaining <= 0) return false;
          const next: Credits = {
            remaining: current.remaining - 1,
            resetAt: current.resetAt,
            ledger: [{ id: `spend-${Date.now()}`, at: Date.now(), label, delta: -1 }, ...current.ledger].slice(0, 40),
          };
          tx.set(userRef, { credits: next, updatedAt: serverTimestamp() }, { merge: true });
          setCredits(next);
          return true;
        });
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : "The credit could not be recorded.");
        return false;
      }
    },
    [uid, fbUser?.email],
  );

  const applyCredits = useCallback((remaining: number) => {
    setCredits((prev) => ({ ...prev, remaining: Math.max(0, remaining) }));
  }, []);

  /**
   * Show a new count and write it down.
   *
   * The server takes the credit and, when it can, reports the number left. This
   * puts that number on screen at once and lowers the record to match, so a
   * page that was spent stays spent after a reload. It only ever lowers: the
   * Firestore rules would refuse a raise, and so would this.
   */
  const syncCredits = useCallback(
    async (remaining: number) => {
      const next = Math.max(0, Math.min(5, Math.round(remaining)));
      setCredits((prev) => {
        if (next >= prev.remaining) return prev;
        return { ...prev, remaining: next };
      });
      const db = getDb();
      if (!db || !uid) return;
      try {
        await setDoc(doc(db, "users", uid), { credits: { remaining: next } }, { merge: true });
      } catch {
        /* the server's own write is the record of truth */
      }
    },
    [uid],
  );

  const getIdToken = useCallback(async (force = false) => {
    const auth = getFbAuth();
    const person = auth?.currentUser;
    if (!person) return null;
    try {
      return await person.getIdToken(force);
    } catch {
      return null;
    }
  }, []);

  // --- ink --------------------------------------------------------------
  const getInk = useCallback((paperId: string, page: number) => ink[`${paperId}:${page}`] ?? [], [ink]);

  const saveInk = useCallback(
    (paperId: string, page: number, strokes: Stroke[]) => {
      setInk((prev) => ({ ...prev, [`${paperId}:${page}`]: strokes }));
      const db = getDb();
      if (!db || !uid) return;
      const key = pageKey(paperId, page);
      pending.current[key] = strokes;
      setInkSaving(true);
      if (saveTimers.current[key]) clearTimeout(saveTimers.current[key]);
      saveTimers.current[key] = setTimeout(() => {
        const write = async () => {
          const queued = pending.current[key];
          if (!queued) return;
          try {
            await setDoc(
              doc(db, "users", uid, "ink", key),
              { paperId, page, strokes: queued, updatedAt: serverTimestamp() },
              { merge: true },
            );
            delete pending.current[key];
            if (!Object.keys(pending.current).length) setInkSaving(false);
          } catch (err) {
            setInkSaving(false);
            setCloudError(err instanceof Error ? err.message : "Your writing could not be saved to the cloud.");
          }
        };
        void write();
      }, 600);
    },
    [uid],
  );

  // --- marked pages -----------------------------------------------------
  const getMarked = useCallback(
    (paperId: string, page: number) => marked.find((m) => m.paperId === paperId && m.page === page),
    [marked],
  );

  const addMarked = useCallback(
    async (record: MarkedRecord) => {
      setMarked((prev) => [record, ...prev.filter((m) => !(m.paperId === record.paperId && m.page === record.page))]);
      const db = getDb();
      if (!db || !uid) return;
      try {
        await setDoc(doc(db, "users", uid, "marked", pageKey(record.paperId, record.page)), {
          paperId: record.paperId,
          page: record.page,
          result: record.result,
          createdAt: record.createdAt,
        });
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : "The marked page could not be saved to the cloud.");
      }
    },
    [uid],
  );

  // --- where they were --------------------------------------------------
  const setContinue = useCallback(
    (ref: { paperId: string; page: number }) => {
      const next = { ...ref, at: Date.now() };
      setContinueReading(next);
      const db = getDb();
      if (!db || !uid) return;
      void setDoc(doc(db, "users", uid), { continue: next, updatedAt: serverTimestamp() }, { merge: true }).catch(
        () => undefined,
      );
    },
    [uid],
  );

  const markSessionSeen = useCallback(() => {
    setSessionSeen(true);
    const db = getDb();
    if (!db || !uid) return;
    void setDoc(doc(db, "users", uid), { sessionSeen: true, updatedAt: serverTimestamp() }, { merge: true }).catch(
      () => undefined,
    );
  }, [uid]);

  const isOwner = isOwnerEmail(fbUser?.email);
  const nextResetAt = credits.resetAt;
  const remainingMs = Math.max(0, nextResetAt - now);
  const hours = Math.floor(remainingMs / 3_600_000);
  const minutes = Math.floor((remainingMs % 3_600_000) / 60_000);
  const countdownLabel = hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
  const resetLabel = new Date(nextResetAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  const value = useMemo<Store>(
    () => ({
      ready,
      user: fbUser
        ? {
            name: fbUser.displayName ?? (fbUser.email ? fbUser.email.split("@")[0] : "Student"),
            email: fbUser.email ?? "",
            photoURL: fbUser.photoURL ?? null,
          }
        : null,
      uid,
      configured: firebaseConfigured,
      missing: firebaseMissing,
      authBusy,
      authError,
      cloudError,
      signIn,
      signOut,
      credits,
      creditsLeft: credits.remaining,
      isOwner,
      unlimited: isOwner && !OWNER_PAYS,
      getIdToken,
      applyCredits,
      syncCredits,
      nextResetAt,
      resetLabel,
      countdownLabel,
      spendCredit,
      ink,
      getInk,
      saveInk,
      inkSaving,
      marked,
      getMarked,
      addMarked,
      continueReading,
      setContinue,
      sessionSeen,
      markSessionSeen,
    }),
    [
      ready,
      fbUser,
      uid,
      authBusy,
      authError,
      cloudError,
      signIn,
      signOut,
      credits,
      isOwner,
      getIdToken,
      applyCredits,
      syncCredits,
      nextResetAt,
      resetLabel,
      countdownLabel,
      spendCredit,
      ink,
      getInk,
      saveInk,
      inkSaving,
      marked,
      getMarked,
      addMarked,
      continueReading,
      setContinue,
      sessionSeen,
      markSessionSeen,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error("useStore must be used inside StoreProvider");
  return store;
}
