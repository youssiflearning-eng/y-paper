/**
 * Credits, counted on the server.
 *
 * The browser used to be the only bookkeeper: it wrote its own counter to its
 * own document, so anyone with the console open could give themselves a hundred
 * pages. Now a page is charged here, against the signed-in person's own record,
 * before any model is called, and refunded if nothing comes back. The Firestore
 * rules were tightened to match: a client may lower its count and may open a new
 * day, but it may never raise it.
 *
 * Everything talks to Firestore over its REST API with the person's own token,
 * so no service-account secret is needed and nobody gains more reach than the
 * account already has.
 */
/**
 * Five pages a day, and five is a ceiling rather than a default: whatever the
 * environment says, no account is given more than five in a day, and the owner
 * account is the only one without a count at all (settled from the token, in
 * mark/route.ts, never from the browser).
 */
export const DAILY_CREDITS = Math.min(5, Number(process.env.NEXT_PUBLIC_DAILY_CREDITS ?? 5) || 5);

/**
 * If Firestore cannot be reached, marking still goes ahead rather than blocking
 * a student, but the page is counted here instead, so an outage is not a way to
 * get more than five. It is per server instance and best effort by nature - it
 * is a floor under the real record, never a replacement for it.
 */
const FALLBACK = new Map<string, { day: string; used: number }>();

function fallbackTake(uid: string): { ok: boolean; remaining: number } {
  const day = new Date().toISOString().slice(0, 10);
  const entry = FALLBACK.get(uid);
  const used = entry && entry.day === day ? entry.used : 0;
  if (used >= DAILY_CREDITS) return { ok: false, remaining: 0 };
  FALLBACK.set(uid, { day, used: used + 1 });
  return { ok: true, remaining: Math.max(0, DAILY_CREDITS - used - 1) };
}

type Doc = { remaining: number; resetAt: number; updateTime?: string; exists: boolean };

function dbBase(): string {
  const project = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "";
  return `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/users`;
}

function midnightAfter(now = Date.now()): number {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
}

function num(field: unknown): number | null {
  const v = field as { integerValue?: string; doubleValue?: number } | undefined;
  if (v?.integerValue !== undefined) return Number(v.integerValue);
  if (v?.doubleValue !== undefined) return Number(v.doubleValue);
  return null;
}

async function read(uid: string, token: string): Promise<Doc | null> {
  const res = await fetch(`${dbBase()}/${encodeURIComponent(uid)}`, {
    headers: { authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (res.status === 404) return { remaining: DAILY_CREDITS, resetAt: midnightAfter(), exists: false };
  if (!res.ok) return null;
  const body = (await res.json()) as {
    updateTime?: string;
    fields?: { credits?: { mapValue?: { fields?: { remaining?: unknown; resetAt?: unknown } } } };
  };
  const inner = body.fields?.credits?.mapValue?.fields;
  const remaining = num(inner?.remaining);
  const resetAt = num(inner?.resetAt);
  return {
    remaining: remaining ?? DAILY_CREDITS,
    resetAt: resetAt ?? midnightAfter(),
    updateTime: body.updateTime,
    exists: true,
  };
}

async function write(
  uid: string,
  token: string,
  remaining: number,
  resetAt: number,
  updateTime?: string,
  create = false,
): Promise<boolean> {
  const name = `projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? ""}/databases/(default)/documents/users/${uid}`;
  const entry = {
    update: {
      name,
      fields: {
        credits: {
          mapValue: {
            fields: {
              remaining: { integerValue: String(Math.max(0, Math.round(remaining))) },
              resetAt: { integerValue: String(Math.round(resetAt)) },
            },
          },
        },
      },
    },
    updateMask: { fieldPaths: ["credits.remaining", "credits.resetAt"] },
    ...(create ? { currentDocument: { exists: false } } : updateTime ? { currentDocument: { updateTime } } : {}),
  };
  const res = await fetch(
    `https://firestore.googleapis.com/v1/projects/${process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? ""}/databases/(default)/documents:commit`,
    {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({ writes: [entry] }),
      cache: "no-store",
    },
  );
  return res.ok;
}

export type Charge = { ok: true; remaining: number | "unlimited" } | { ok: false; reason: "empty" | "error" };

/** Take one credit for a page that is about to be marked. */
export async function charge(uid: string, token: string): Promise<Charge> {
  try {
    return await chargeOnce(uid, token);
  } catch {
    // the record could not be reached: the page is still marked, but it is
    // counted here so the day's five cannot be exceeded by an outage
    const taken = fallbackTake(uid);
    return taken.ok
      ? { ok: true, remaining: taken.remaining }
      : { ok: false, reason: "empty" };
  }
}

async function chargeOnce(uid: string, token: string): Promise<Charge> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const doc = await read(uid, token);
    // if the record cannot be read we count the page here instead: the day is
    // still capped at five, it is simply counted in memory
    if (!doc) {
      const taken = fallbackTake(uid);
      return taken.ok ? { ok: true, remaining: taken.remaining } : { ok: false, reason: "empty" };
    }
    const fresh = Date.now() >= doc.resetAt;
    // never trust a number larger than the day's allowance, even if the record
    // was edited by hand: five is the ceiling whatever the document says
    const left = fresh ? DAILY_CREDITS : Math.min(doc.remaining, DAILY_CREDITS);
    if (left <= 0) return { ok: false, reason: "empty" };
    const resetAt = fresh ? midnightAfter() : doc.resetAt;
    const written = await write(uid, token, left - 1, resetAt, doc.updateTime, !doc.exists);
    if (written) return { ok: true, remaining: left - 1 };
    if (!doc.updateTime) return { ok: false, reason: "error" };
  }
  return { ok: false, reason: "error" };
}

/** Give the credit back when every target failed. */
export async function refund(uid: string, token: string): Promise<void> {
  try {
    await refundOnce(uid, token);
  } catch {
    /* a credit that cannot be returned is a smaller harm than a failed page */
  }
}

async function refundOnce(uid: string, token: string): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const doc = await read(uid, token);
    if (!doc) return;
    if (Date.now() >= doc.resetAt) return;
    if (doc.remaining >= DAILY_CREDITS) return;
    const done = await write(uid, token, doc.remaining + 1, doc.resetAt, doc.updateTime);
    if (done) return;
  }
}

export function creditsLeftToday(): number {
  return DAILY_CREDITS;
}

