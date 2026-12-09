import { after } from 'next/server';
import { userFromRequest } from '@/lib/auth';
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
import {
  getInkVersion,
  getMarkRunByClaim,
  getPaper,
  saveMarkRun,
  setRunExport,
} from '@/lib/papers';
import { exportPath, readStorageBytes, writeStorageBytes } from '@/lib/storage';
import { renderAnnotatedPdf } from '@/lib/worker';
import { AdminUnavailableError } from '@/lib/db';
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
  context: { params: Promise<{ paperId: string; page: string }> },
) {
  try {
    return await markOnePage(request, context);
  } catch (error) {
    // Every Firestore call in here goes through the same guard, so a deployment
    // without a service account answers 503 — "not configured" — rather than a
    // bare 500 that says nothing about what is wrong.
    if (error instanceof AdminUnavailableError) {
      return Response.json({ error: 'not_configured', refunded: true }, { status: 503 });
    }
    console.error('[mark] the request failed:', (error as Error).message);
    return Response.json({ error: 'unavailable', refunded: true }, { status: 503 });
  }
}

async function markOnePage(
  request: Request,
  { params }: { params: Promise<{ paperId: string; page: string }> },
) {
  const { paperId, page } = await params;

  // 1. authenticate the session
  const user = await userFromRequest(request);
  if (!user) {
    return Response.json({ error: 'unauthenticated' }, { status: 401 });
  }
  const userId = user.id;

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

  const image = parseImageDataUrl(String(body.composite ?? ''));
  if (!image || image.bytes > MAX_COMPOSITE_BYTES) {
    return Response.json({ error: 'bad_request', detail: 'page image missing' }, { status: 400 });
  }

  let paper;
  try {
    // 2. authorise: this paper belongs to this user
    paper = await getPaper(userId, paperId);
  } catch (error) {
    if (error instanceof AdminUnavailableError) {
      return Response.json({ error: 'not_configured', refunded: true }, { status: 503 });
    }
    throw error;
  }
  if (!paper) {
    return Response.json({ error: 'forbidden' }, { status: 403 });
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
  //
  // A paper without a mark scheme cannot be marked: the model would be asked to
  // invent the answers. The student is told so, and no page is spent.
  if (!paper.markSchemeText || paper.markSchemeText.trim().length === 0) {
    return Response.json(
      {
        error: 'mark_scheme_missing',
        detail: 'this paper has no mark scheme, so it cannot be marked yet',
        refunded: true,
      },
      { status: 422 },
    );
  }

  const key = idempotencyKey(paperId, pageNo, inkVersion, paper.markSchemeVersion);
  if (body.idempotencyKey && body.idempotencyKey !== key) {
    return Response.json(
      { error: 'bad_request', detail: 'idempotency key does not match the server' },
      { status: 400 },
    );
  }

  // 5. claim the page
  let claim;
  try {
    claim = await claimPage({ userId, idemKey: key, paperId, pageNo, inkVersion });
  } catch (error) {
    if (error instanceof AdminUnavailableError) {
      return Response.json({ error: 'not_configured', refunded: true }, { status: 503 });
    }
    throw error;
  }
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
    const existing = await waitForRun(userId, paperId, claim.claimId);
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
    markSchemeText: paper.markSchemeText ?? '',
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
    await releasePageMark(userId, claim.claimId, 'provider_error');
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
    await releasePageMark(userId, claim.claimId, 'invalid_marking');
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
  await commitPageMark(userId, claim.claimId, runId);

  after(async () => {
    try {
      await buildExport(userId, paperId, runId, validation.spec, pageNo, paper.sourcePath);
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
  userId: string,
  paperId: string,
  runId: string,
  spec: MarkingSpec,
  pageNo: number,
  sourcePath: string | null,
): Promise<void> {
  if (!sourcePath) return;
  const bytes = await readStorageBytes(sourcePath);
  if (!bytes) return;
  const result = await renderAnnotatedPdf(bytes, spec, `${paperId} page ${pageNo}`);
  const path = exportPath(userId, paperId);
  await writeStorageBytes(path, result.bytes, 'application/pdf');
  await setRunExport(userId, paperId, runId, path);
}

/** Wait for the run of an already-claimed page. */
async function waitForRun(
  userId: string,
  paperId: string,
  claimId: string,
): Promise<unknown | null> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const run = await getMarkRunByClaim(userId, paperId, claimId);
    if (run) {
      return {
        id: run.id,
        page: run.page,
        spec: run.spec,
        total: { awarded: run.totalAwarded, max: run.totalMax },
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return null;
}
