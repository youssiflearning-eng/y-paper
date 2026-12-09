import { after } from 'next/server';
import { getSession } from '@/lib/auth';
import { markPage, ProviderUnreadableError } from '@/lib/ai';
import { buildMarkingPrompt } from '@/lib/ai/prompt';
import { convertSpecToPoints } from '@/lib/marking/convert';
import { validateMarkingSpec } from '@/lib/marking/schema';
import { parseImageDataUrl } from '@/lib/image';
import {
  claimPage,
  commitPageMark,
  getQuota,
  idempotencyKey,
  releasePageMark,
  retryAfterSeconds,
} from '@/lib/quota';
import { getInkVersion, getPaper, saveMarkRun, setRunExport } from '@/lib/papers';
import { readPaperFileBytes, putPaperFile } from '@/lib/blob';
import { renderAnnotatedPdf } from '@/lib/worker';
import type { MarkingSpec } from '@/lib/marking/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_COMPOSITE_BYTES = 4 * 1024 * 1024;

/**
 * Mark one page.
 *
 * The order is fixed and every step has a reason:
 *   1. authenticate          2. authorise the paper      3. validate the request
 *   4. recompute the idempotency key on the server
 *   5. claim the page        6. call the model           7. validate the answer
 *   8. commit + store the run + queue the PDF job        9. answer with the quota
 *
 * The claim comes BEFORE the model call: a student cannot fire twenty parallel
 * requests and get past a check that happens at the end. Every failure releases
 * the claim, so a page that produced no marking never costs a page.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ paperId: string; page: string }> },
) {
  const { paperId, page } = await params;

  // 1. authenticate the session
  const session = await getSession();
  if (!session?.user) {
    return Response.json({ error: 'unauthenticated' }, { status: 401 });
  }
  const userId = session.user.id;

  // 2. authorise: this paper belongs to this user
  const paper = await getPaper(userId, paperId);
  if (!paper) {
    return Response.json({ error: 'forbidden' }, { status: 403 });
  }

  // 3. validate the request
  const pageNo = Number(page);
  if (!Number.isInteger(pageNo) || pageNo < 1 || pageNo > 200) {
    return Response.json({ error: 'bad_request', detail: 'page out of range' }, { status: 400 });
  }

  const body = (await request.json().catch(() => null)) as {
    inkVersion?: number;
    composite?: string;
    pageWidth?: number;
    pageHeight?: number;
    idempotencyKey?: string;
  } | null;

  if (!body) {
    return Response.json({ error: 'bad_request', detail: 'malformed request' }, { status: 400 });
  }

  const inkVersion = Number(body.inkVersion);
  const pageWidth = Number(body.pageWidth);
  const pageHeight = Number(body.pageHeight);
  if (!Number.isFinite(inkVersion) || inkVersion < 0) {
    return Response.json({ error: 'bad_request', detail: 'ink version missing' }, { status: 400 });
  }
  if (
    !Number.isFinite(pageWidth) ||
    !Number.isFinite(pageHeight) ||
    pageWidth < 50 ||
    pageWidth > 5000 ||
    pageHeight < 50 ||
    pageHeight > 5000
  ) {
    return Response.json({ error: 'bad_request', detail: 'page size missing' }, { status: 400 });
  }
  if (!paper.mark_scheme_text) {
    return Response.json(
      { error: 'bad_request', detail: 'this paper has no mark scheme yet' },
      { status: 400 },
    );
  }

  const image = parseImageDataUrl(String(body.composite ?? ''));
  if (!image || image.bytes > MAX_COMPOSITE_BYTES) {
    return Response.json({ error: 'bad_request', detail: 'page image missing' }, { status: 400 });
  }

  // the ink version on the request must match the server's
  const currentInkVersion = await getInkVersion(userId, paperId, pageNo);
  if (currentInkVersion !== inkVersion) {
    return Response.json(
      { error: 'stale_ink', current_ink_version: currentInkVersion },
      { status: 409 },
    );
  }

  // 4. recompute the idempotency key on the server
  const key = idempotencyKey(paperId, pageNo, inkVersion, paper.mark_scheme_version);
  if (body.idempotencyKey && body.idempotencyKey !== key) {
    return Response.json(
      { error: 'bad_request', detail: 'idempotency key does not match the server' },
      { status: 400 },
    );
  }

  // 5. claim the page
  const claim = await claimPage({ userId, idemKey: key, paperId, pageNo, inkVersion });
  if (claim.status === 'quota_exceeded') {
    const quota = await getQuota(userId);
    return Response.json(
      {
        error: 'quota_exceeded',
        used: quota.used,
        limit: quota.limit,
        resets_at: quota.resets_at,
        retry_after_seconds: retryAfterSeconds(quota),
      },
      { status: 429, headers: { 'Retry-After': String(retryAfterSeconds(quota)) } },
    );
  }

  if (claim.alreadyClaimed) {
    // the same ink was already claimed: hand back the run it produced
    const existing = await waitForRun(claim.claimId);
    if (existing) {
      const quota = await getQuota(userId);
      return Response.json(
        { run: existing, quota, already_claimed: true },
        { headers: { 'X-Quota-Remaining': String(quota.remaining) } },
      );
    }
    const quota = await getQuota(userId);
    return Response.json(
      { error: 'marking_unavailable', refunded: true, quota },
      { status: 503, headers: { 'X-Quota-Remaining': String(quota.remaining) } },
    );
  }

  // 6. call the model
  const prompt = buildMarkingPrompt({
    pageNumber: pageNo,
    pageWidth,
    pageHeight,
    imageWidth: image.width,
    imageHeight: image.height,
    markSchemeText: paper.mark_scheme_text ?? '',
  });

  let rawSpec: unknown;
  try {
    const result = await markPage({
      prompt,
      imageBase64: image.base64,
      imageMimeType: image.mimeType,
    });
    rawSpec = result.spec;
  } catch (error) {
    await releasePageMark(claim.claimId, 'provider_error');
    console.error('[mark] provider failed:', (error as Error).message);
    const quota = await getQuota(userId);
    if (error instanceof ProviderUnreadableError) {
      return Response.json(
        { error: 'invalid_marking', detail: 'the page could not be read', refunded: true, quota },
        { status: 422, headers: { 'X-Quota-Remaining': String(quota.remaining) } },
      );
    }
    return Response.json(
      { error: 'marking_unavailable', refunded: true, quota },
      { status: 502, headers: { 'X-Quota-Remaining': String(quota.remaining) } },
    );
  }

  // 7. validate the answer
  const converted = convertSpecToPoints(
    rawSpec,
    pageWidth,
    pageHeight,
    image.width,
    image.height,
  );
  const validation = validateMarkingSpec(converted);
  if (!validation.ok) {
    await releasePageMark(claim.claimId, 'invalid_marking');
    console.error('[mark] invalid marking:', validation.detail);
    const quota = await getQuota(userId);
    return Response.json(
      { error: 'invalid_marking', detail: validation.detail, refunded: true, quota },
      { status: 422, headers: { 'X-Quota-Remaining': String(quota.remaining) } },
    );
  }

  // 8. commit, store the run, queue the PDF job
  const runId = `r_${paperId}_${pageNo}_${Date.now().toString(36)}`;
  await saveMarkRun({
    id: runId,
    paperId,
    userId,
    pageNo,
    spec: validation.spec,
    totalAwarded: validation.spec.total.awarded,
    totalMax: validation.spec.total.max,
    qa: null,
  });
  await commitPageMark(claim.claimId, runId);

  after(async () => {
    try {
      await buildExport(paperId, userId, runId, validation.spec, pageNo);
    } catch (error) {
      console.error('[mark] export job failed:', (error as Error).message);
    }
  });

  // 9. answer with the run and the new quota state
  const quota = await getQuota(userId);
  return Response.json(
    {
      run: {
        id: runId,
        page: pageNo,
        spec: validation.spec,
        total: validation.spec.total,
      },
      quota,
      already_claimed: false,
    },
    { headers: { 'X-Quota-Remaining': String(quota.remaining) } },
  );
}

/** The annotated PDF is a bonus, never a blocker: the marks are already saved. */
async function buildExport(
  paperId: string,
  userId: string,
  runId: string,
  spec: MarkingSpec,
  pageNo: number,
): Promise<void> {
  const paper = await getPaper(userId, paperId);
  if (!paper?.question_blob) return;
  const bytes = await readPaperFileBytes(paper.question_blob);
  if (!bytes) return;
  const result = await renderAnnotatedPdf(bytes, spec, `${paper.code} page ${pageNo}`);
  const pathname = await putPaperFile(paperId, 'export', result.bytes, 'application/pdf');
  await setRunExport(runId, pathname);
}

/** Wait for the run of an already-claimed page. */
async function waitForRun(claimId: string): Promise<unknown | null> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const run = await getMarkRunByClaim(claimId);
    if (run) return run;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return null;
}

async function getMarkRunByClaim(claimId: string): Promise<unknown | null> {
  const { one } = await import('@/lib/db');
  const row = await one<{
    id: string;
    page_no: number;
    spec: unknown;
    total_awarded: string | null;
    total_max: string | null;
  }>(
    `select r.id, r.page_no, r.spec, r.total_awarded, r.total_max
       from page_marks m
       join mark_runs r on r.id = m.run_id
      where m.id = $1`,
    [claimId],
  );
  if (!row) return null;
  return {
    id: row.id,
    page: row.page_no,
    spec: row.spec,
    total: { awarded: Number(row.total_awarded ?? 0), max: Number(row.total_max ?? 0) },
  };
}
