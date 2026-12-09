import { createHash } from 'node:crypto';
import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { claimsCol, db } from './db';
import { serverEnv } from './env';

/**
 * The five-pages-a-day limit.
 *
 * The count is derived from the ledger on every read and the claim happens inside
 * one Firestore transaction, so a counter in the client is decoration, not a
 * limit: ten parallel requests produce five claims and five refusals.
 *
 * A claim that produced no marking is marked as released. It stays in the
 * ledger as a record of what happened, but it no longer counts against the
 * limit, and the student may take that page again.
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

/** The states a claim row can be in. */
export type ClaimState = 'reserved' | 'committed' | 'released';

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
  /** True when the claim that already exists has rolled out of the window. */
  existingExpired?: boolean;
}): QuotaDecision {
  if (input.existingState === 'committed') {
    // the marking is done: the same ink always gives the same answer back
    return { action: 'reuse', state: 'committed' };
  }
  if (input.existingState === 'reserved' && !input.existingExpired) {
    // the same ink is already claimed and still in flight
    return { action: 'reuse', state: 'reserved' };
  }
  // a released claim is a page that was given back, and an expired one is a
  // claim whose marking never came back: both may be taken again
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

/** The claim rows of this student, with their state. */
async function ledgerRows(userId: string): Promise<LedgerClaim[]> {
  const claims = await claimsCol(userId).where('createdAt', '>=', cutoffTimestamp()).get();
  const rows: LedgerClaim[] = [];
  for (const doc of claims.docs) {
    const at = doc.get('createdAt');
    const millis = at && typeof at.toMillis === 'function' ? at.toMillis() : null;
    if (millis === null) continue;
    rows.push({ createdAt: millis, released: doc.get('state') === 'released' });
  }
  return rows;
}

export async function getQuota(userId: string): Promise<QuotaState> {
  const limit = serverEnv().quotaLimit;
  const rows = await ledgerRows(userId);
  const { live, oldest } = liveClaimsInWindow(rows, Date.now());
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
    // every read happens before every write
    const existing = await tx.get(claimRef);
    const existingState = existing.exists
      ? String(existing.get('state') ?? 'reserved')
      : null;
    const existingAt = existing.exists ? existing.get('createdAt') : null;
    const existingMillis =
      existingAt && typeof existingAt.toMillis === 'function' ? existingAt.toMillis() : null;
    const existingExpired =
      existingMillis !== null && existingMillis < Date.now() - WINDOW_MS;

    const window = await tx.get(claims.where('createdAt', '>=', cutoffTimestamp()));
    let live = 0;
    for (const doc of window.docs) {
      if (doc.get('state') === 'released') continue;
      live += 1;
    }

    const decision = decideClaim({ existingState, live, limit, existingExpired });
    if (decision.action === 'reuse') {
      result = {
        status: decision.state,
        claimId: input.idemKey,
        alreadyClaimed: true,
      };
      return;
    }
    if (decision.action === 'refuse') {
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

/**
 * The claim failed: it stops counting against the limit and the page is free
 * again. The row stays in the ledger, so the attempt is still on the record.
 */
export async function releasePageMark(
  userId: string,
  claimId: string,
  reason: string,
): Promise<void> {
  const ref = claimsCol(userId).doc(claimId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return;
  await ref.update({
    state: 'released',
    reason,
    releasedAt: FieldValue.serverTimestamp(),
  });
}

/** Seconds until the next page frees up. */
export function retryAfterSeconds(quota: QuotaState): number {
  if (!quota.resets_at) return 3600;
  const diff = new Date(quota.resets_at).getTime() - Date.now();
  return Math.max(1, Math.round(diff / 1000));
}
