import { createHash } from 'node:crypto';
import { FieldPath, FieldValue, Timestamp } from 'firebase-admin/firestore';
import { claimsCol, db, releasesCol } from './db';
import { serverEnv } from './env';

/**
 * The five-pages-a-day limit.
 *
 * The count is derived from the ledger on every read and the claim happens inside
 * one Firestore transaction, so a counter in the client is decoration, not a
 * limit: ten parallel requests produce five claims and five refusals.
 *
 * A claim that produced no marking is moved out of the live ledger into the
 * releases ledger, so a failed page costs the student nothing.
 */
export const WINDOW_MS = 24 * 60 * 60 * 1000;

export interface QuotaState {
  used: number;
  limit: number;
  remaining: number;
  resets_at: string | null;
  mode: 'rolling';
}

export type ClaimResult =
  | { status: 'quota_exceeded'; claimId: null; alreadyClaimed: false }
  | {
      status: 'reserved' | 'committed' | 'released';
      claimId: string;
      alreadyClaimed: boolean;
    };

/** sha256(paper | page | ink_version | ms_version) — recomputed on the server. */
export function idempotencyKey(
  paperId: string,
  pageNo: number,
  inkVersion: number,
  msVersion: number,
): string {
  return createHash('sha256')
    .update(`${paperId}|${pageNo}|${inkVersion}|${msVersion}`)
    .digest('hex');
}

function cutoffTimestamp(): Timestamp {
  return Timestamp.fromMillis(Date.now() - WINDOW_MS);
}

/* ------------------------------------------------------------------------- *
 * The rules, in plain functions.
 *
 * The transaction below is the atomicity; these are the decisions it makes.
 * They are pure on purpose, so the rules can be proved without a database.
 * ------------------------------------------------------------------------- */

/** A claim inside this many milliseconds of now still counts. */
export function windowCutoff(now: number): number {
  return now - WINDOW_MS;
}

export interface LedgerClaim {
  createdAt: number;
  released: boolean;
}

/** The live claims inside the rolling window, and the oldest of them. */
export function liveClaimsInWindow(
  claims: LedgerClaim[],
  now: number,
): { live: number; oldest: number | null } {
  const cutoff = windowCutoff(now);
  let live = 0;
  let oldest: number | null = null;
  for (const claim of claims) {
    if (claim.released) continue;
    if (claim.createdAt < cutoff) continue;
    live += 1;
    if (oldest === null || claim.createdAt < oldest) oldest = claim.createdAt;
  }
  return { live, oldest };
}

export type QuotaDecision =
  | { action: 'reuse'; state: 'reserved' | 'committed' | 'released' }
  | { action: 'claim' }
  | { action: 'refuse' };

/**
 * What a claim request should do.
 *
 * A request that names a claim that already exists is that claim, whatever it
 * became. Otherwise the request takes a page if there is one left, and is
 * refused if there is not.
 */
export function decideClaim(input: {
  existingState: string | null;
  live: number;
  limit: number;
}): QuotaDecision {
  if (input.existingState) {
    const state = input.existingState;
    return {
      action: 'reuse',
      state: state === 'committed' ? 'committed' : state === 'released' ? 'released' : 'reserved',
    };
  }
  if (input.live >= input.limit) return { action: 'refuse' };
  return { action: 'claim' };
}

/** The state the chip shows, derived from the ledger and never from a counter. */
export function quotaStateFrom(input: {
  live: number;
  limit: number;
  oldest: number | null;
}): QuotaState {
  const resetsAt = input.oldest === null ? null : new Date(input.oldest + WINDOW_MS);
  return {
    used: input.live,
    limit: input.limit,
    remaining: Math.max(0, input.limit - input.live),
    resets_at: resetsAt ? resetsAt.toISOString() : null,
    mode: 'rolling',
  };
}

async function releasedIds(userId: string, ids: string[]): Promise<Set<string>> {
  const out = new Set<string>();
  if (ids.length === 0) return out;
  const snapshots = await releasesCol(userId)
    .where(FieldPath.documentId(), 'in', ids.slice(0, 30))
    .get();
  for (const snapshot of snapshots.docs) out.add(snapshot.id);
  return out;
}

export async function getQuota(userId: string): Promise<QuotaState> {
  const limit = serverEnv().quotaLimit;
  const claims = await claimsCol(userId).where('createdAt', '>=', cutoffTimestamp()).get();
  const ids = claims.docs.map((doc) => doc.id);
  const released = await releasedIds(userId, ids);

  const ledger: LedgerClaim[] = [];
  for (const doc of claims.docs) {
    const at = doc.get('createdAt');
    const millis = at && typeof at.toMillis === 'function' ? at.toMillis() : null;
    if (millis === null) continue;
    ledger.push({ createdAt: millis, released: released.has(doc.id) });
  }

  const { live, oldest } = liveClaimsInWindow(ledger, Date.now());
  return quotaStateFrom({ live, limit, oldest });
}

/** Claim one page. Returns the ledger row's state. */
export async function claimPage(input: {
  userId: string;
  idemKey: string;
  paperId: string;
  pageNo: number;
  inkVersion: number;
}): Promise<ClaimResult> {
  const limit = serverEnv().quotaLimit;
  const claims = claimsCol(input.userId);
  const claimRef = claims.doc(input.idemKey);
  let result: ClaimResult = {
    status: 'quota_exceeded',
    claimId: null,
    alreadyClaimed: false,
  };

  await db().runTransaction(async (tx) => {
    // an idempotent retry finds its own claim and nothing else
    const existing = await tx.get(claimRef);
    if (existing.exists) {
      const state = String(existing.get('state') ?? 'reserved');
      result = {
        status: state === 'committed' ? 'committed' : state === 'released' ? 'released' : 'reserved',
        claimId: input.idemKey,
        alreadyClaimed: true,
      };
      return;
    }

    // every read happens before every write
    const window = await tx.get(claims.where('createdAt', '>=', cutoffTimestamp()));
    const ids = window.docs.map((doc) => doc.id);
    const released = new Set<string>();
    if (ids.length > 0) {
      const releases = await tx.getAll(...ids.map((id) => releasesCol(input.userId).doc(id)));
      for (const release of releases) {
        if (release.exists) released.add(release.id);
      }
    }

    const decision = decideClaim({
      existingState: null,
      live: window.size - released.size,
      limit,
    });
    if (decision.action !== 'claim') {
      result = { status: 'quota_exceeded', claimId: null, alreadyClaimed: false };
      return;
    }

    tx.set(claimRef, {
      key: input.idemKey,
      paperId: input.paperId,
      page: input.pageNo,
      inkVersion: input.inkVersion,
      state: 'reserved',
      createdAt: FieldValue.serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + WINDOW_MS),
    });
    result = { status: 'reserved', claimId: input.idemKey, alreadyClaimed: false };
  });

  return result;
}

/** The claim succeeded: it now counts against the limit. */
export async function commitPageMark(
  userId: string,
  claimId: string,
  runId: string,
): Promise<void> {
  await claimsCol(userId).doc(claimId).update({
    state: 'committed',
    runId,
    committedAt: FieldValue.serverTimestamp(),
  });
}

/** The claim failed: it leaves the live ledger and the page is free again. */
export async function releasePageMark(
  userId: string,
  claimId: string,
  reason: string,
): Promise<void> {
  const ref = claimsCol(userId).doc(claimId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return;
  const data = snapshot.data() ?? {};
  const batch = db().batch();
  batch.delete(ref);
  batch.set(releasesCol(userId).doc(claimId), {
    ...data,
    state: 'released',
    reason,
    releasedAt: FieldValue.serverTimestamp(),
  });
  await batch.commit();
}

/** Seconds until the next page frees up. */
export function retryAfterSeconds(quota: QuotaState): number {
  if (!quota.resets_at) return 3600;
  const diff = new Date(quota.resets_at).getTime() - Date.now();
  return Math.max(1, Math.round(diff / 1000));
}
