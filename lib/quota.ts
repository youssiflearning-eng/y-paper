import { createHash } from 'node:crypto';
import { one, query } from './db';
import { serverEnv } from './env';

/**
 * The five-pages-a-day limit.
 *
 * The count is derived from the ledger on every read and the claim happens inside
 * one transaction under an advisory lock, so a counter in the client is
 * decoration, not a limit.
 */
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

export async function getQuota(userId: string): Promise<QuotaState> {
  const limit = serverEnv().quotaLimit;
  const rows = await query<{ count: string; oldest: string | null }>(
    `select count(*)::text as count, min(created_at) as oldest
       from page_marks
      where user_id = $1
        and status <> 'released'
        and created_at > now() - interval '24 hours'`,
    [userId],
  );
  const used = Number(rows[0]?.count ?? '0');
  const oldest = rows[0]?.oldest ? new Date(rows[0].oldest) : null;
  const resetsAt = oldest ? new Date(oldest.getTime() + 24 * 3600 * 1000) : null;
  return {
    used,
    limit,
    remaining: Math.max(0, limit - used),
    resets_at: resetsAt ? resetsAt.toISOString() : null,
    mode: 'rolling',
  };
}

/** Claim one page. Returns the ledger row's state. */
export async function claimPage(input: {
  userId: string;
  idemKey: string;
  paperId: string;
  pageNo: number;
  inkVersion: number;
}): Promise<ClaimResult> {
  const rows = await query<{ claim_id: string | null; claim_status: string; already_claimed: boolean }>(
    `select claim_id, claim_status, already_claimed from claim_page_mark($1, $2, $3, $4, $5, $6)`,
    [
      input.userId,
      input.idemKey,
      input.paperId,
      input.pageNo,
      input.inkVersion,
      serverEnv().quotaLimit,
    ],
  );
  const row = rows[0];
  if (!row) return { status: 'quota_exceeded', claimId: null, alreadyClaimed: false };
  if (row.claim_status === 'quota_exceeded') {
    return { status: 'quota_exceeded', claimId: null, alreadyClaimed: false };
  }
  const status = row.claim_status as ClaimResult['status'];
  if (status === 'quota_exceeded') {
    return { status, claimId: null, alreadyClaimed: false };
  }
  return {
    status,
    claimId: row.claim_id as string,
    alreadyClaimed: row.already_claimed,
  };
}

export async function commitPageMark(claimId: string, runId: string): Promise<void> {
  await query(
    `update page_marks
        set status = 'committed', run_id = $2, committed_at = now()
      where id = $1 and status = 'reserved'`,
    [claimId, runId],
  );
}

export async function releasePageMark(claimId: string, reason: string): Promise<void> {
  await query(
    `update page_marks
        set status = 'released', released_at = now(), release_reason = $2
      where id = $1 and status = 'reserved'`,
    [claimId, reason],
  );
}

export async function findRunForClaim(claimId: string): Promise<{ id: string } | null> {
  return one<{ id: string }>(`select run_id as id from page_marks where id = $1`, [claimId]);
}

/** Seconds until the next page frees up. */
export function retryAfterSeconds(quota: QuotaState): number {
  if (!quota.resets_at) return 3600;
  const diff = new Date(quota.resets_at).getTime() - Date.now();
  return Math.max(1, Math.round(diff / 1000));
}
