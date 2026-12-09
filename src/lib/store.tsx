"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { MarkResult } from "./marking";

export type Stroke = {
  q: number;
  w: number;
  points: { x: number; y: number; p: number }[];
};

export type SavedPage = { strokes: Stroke[]; updatedAt: number };

export type MarkedRecord = {
  id: string;
  paperId: string;
  page: number;
  result: MarkResult;
  createdAt: number;
};

export type LedgerRow = { id: string; at: number; label: string; delta: number };

export type User = { name: string; email: string };

type Credits = { remaining: number; resetAt: number; ledger: LedgerRow[] };

type ContinueRef = { paperId: string; page: number; at: number } | null;

type Store = {
  ready: boolean;
  user: User | null;
  signIn: () => void;
  signOut: () => void;
  credits: Credits;
  creditsLeft: number;
  nextResetAt: number;
  resetLabel: string;
  countdownLabel: string;
  spendCredit: (label: string) => boolean;
  refundCredit: (label: string) => void;
  ink: Record<string, SavedPage>;
  getInk: (paperId: string, page: number) => Stroke[];
  saveInk: (paperId: string, page: number, strokes: Stroke[]) => void;
  marked: MarkedRecord[];
  getMarked: (paperId: string, page: number) => MarkedRecord | undefined;
  addMarked: (record: MarkedRecord) => void;
  continueReading: ContinueRef;
  setContinue: (ref: { paperId: string; page: number }) => void;
  sessionSeen: boolean;
  markSessionSeen: () => void;
};

const Ctx = createContext<Store | null>(null);

const KEYS = {
  user: "ypaper.user.v1",
  credits: "ypaper.credits.v1",
  ink: "ypaper.ink.v1",
  marked: "ypaper.marked.v1",
  cont: "ypaper.continue.v1",
  seen: "ypaper.session.v1",
};

const DAILY = 5;

function midnightAfter(now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 0);
  return d.getTime();
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the page still works for this visit */
  }
}

function freshCredits(resetAt = midnightAfter()): Credits {
  return {
    remaining: DAILY,
    resetAt,
    ledger: [
      {
        id: `fresh-${resetAt}`,
        at: resetAt - 24 * 60 * 60 * 1000,
        label: "Fresh credits",
        delta: DAILY,
      },
    ],
  };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [credits, setCredits] = useState<Credits>(() => freshCredits());
  const [ink, setInk] = useState<Record<string, SavedPage>>({});
  const [marked, setMarked] = useState<MarkedRecord[]>([]);
  const [continueReading, setContinueReading] = useState<ContinueRef>(null);
  const [sessionSeen, setSessionSeen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const storedUser = read<User | null>(KEYS.user, null);
    const storedCredits = read<Credits | null>(KEYS.credits, null);
    const storedInk = read<Record<string, SavedPage>>(KEYS.ink, {});
    const storedMarked = read<MarkedRecord[]>(KEYS.marked, []);
    const storedCont = read<ContinueRef>(KEYS.cont, null);
    const seen = read<boolean>(KEYS.seen, false);

    let c = storedCredits ?? freshCredits();
    if (Date.now() >= c.resetAt) {
      const resetAt = midnightAfter();
      c = {
        remaining: DAILY,
        resetAt,
        ledger: [...c.ledger, { id: `fresh-${resetAt}`, at: resetAt - 86400000, label: "Fresh credits", delta: DAILY }].slice(-40),
      };
      write(KEYS.credits, c);
    }

    setUser(storedUser);
    setCredits(c);
    setInk(storedInk);
    setMarked(storedMarked);
    setContinueReading(storedCont);
    setSessionSeen(seen);
    setNow(Date.now());
    setReady(true);
  }, []);

  useEffect(() => {
    tick.current = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      if (tick.current) clearInterval(tick.current);
    };
  }, []);

  // midnight rollover: credits come back at 00:00 in the student's own time zone
  useEffect(() => {
    if (!ready) return;
    if (now >= credits.resetAt) {
      const resetAt = midnightAfter(new Date(now));
      const next: Credits = {
        remaining: DAILY,
        resetAt,
        ledger: [
          ...credits.ledger,
          { id: `fresh-${resetAt}`, at: credits.resetAt, label: "Fresh credits", delta: DAILY },
        ].slice(-40),
      };
      setCredits(next);
      write(KEYS.credits, next);
    }
  }, [now, ready, credits]);

  const signIn = useCallback(() => {
    const next = { name: "Youssif", email: "youssif@y-paper.app" };
    setUser(next);
    write(KEYS.user, next);
  }, []);

  const signOut = useCallback(() => {
    setUser(null);
    write(KEYS.user, null);
    setSessionSeen(false);
    write(KEYS.seen, false);
  }, []);

  const spendCredit = useCallback(
    (label: string) => {
      let ok = false;
      setCredits((c) => {
        if (c.remaining <= 0) return c;
        ok = true;
        const next: Credits = {
          remaining: c.remaining - 1,
          resetAt: c.resetAt,
          ledger: [{ id: `spend-${Date.now()}`, at: Date.now(), label, delta: -1 }, ...c.ledger],
        };
        write(KEYS.credits, next);
        return next;
      });
      return ok;
    },
    [],
  );

  const refundCredit = useCallback((label: string) => {
    setCredits((c) => {
      const next: Credits = {
        remaining: Math.min(DAILY, c.remaining + 1),
        resetAt: c.resetAt,
        ledger: [{ id: `refund-${Date.now()}`, at: Date.now(), label, delta: 1 }, ...c.ledger],
      };
      write(KEYS.credits, next);
      return next;
    });
  }, []);

  const getInk = useCallback(
    (paperId: string, page: number) => ink[`${paperId}:${page}`]?.strokes ?? [],
    [ink],
  );

  const saveInk = useCallback((paperId: string, page: number, strokes: Stroke[]) => {
    setInk((prev) => {
      const next = { ...prev, [`${paperId}:${page}`]: { strokes, updatedAt: Date.now() } };
      write(KEYS.ink, next);
      return next;
    });
  }, []);

  const getMarked = useCallback(
    (paperId: string, page: number) => marked.find((m) => m.paperId === paperId && m.page === page),
    [marked],
  );

  const addMarked = useCallback((record: MarkedRecord) => {
    setMarked((prev) => {
      const next = [record, ...prev.filter((m) => !(m.paperId === record.paperId && m.page === record.page))].slice(0, 60);
      write(KEYS.marked, next);
      return next;
    });
  }, []);

  const setContinue = useCallback((ref: { paperId: string; page: number }) => {
    const next = { ...ref, at: Date.now() };
    setContinueReading(next);
    write(KEYS.cont, next);
  }, []);

  const markSessionSeen = useCallback(() => {
    setSessionSeen(true);
    write(KEYS.seen, true);
  }, []);

  const nextResetAt = credits.resetAt;

  const remainingMs = Math.max(0, nextResetAt - now);
  const hours = Math.floor(remainingMs / 3_600_000);
  const minutes = Math.floor((remainingMs % 3_600_000) / 60_000);
  const countdownLabel = hours > 0 ? `${hours} h ${minutes} min` : `${minutes} min`;
  const resetLabel = new Date(nextResetAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  const value = useMemo<Store>(
    () => ({
      ready,
      user,
      signIn,
      signOut,
      credits,
      creditsLeft: credits.remaining,
      nextResetAt,
      resetLabel,
      countdownLabel,
      spendCredit,
      refundCredit,
      ink,
      getInk,
      saveInk,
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
      user,
      signIn,
      signOut,
      credits,
      nextResetAt,
      resetLabel,
      countdownLabel,
      spendCredit,
      refundCredit,
      ink,
      getInk,
      saveInk,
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
