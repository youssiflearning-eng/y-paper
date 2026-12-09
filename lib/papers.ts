import { FieldValue, Timestamp } from 'firebase-admin/firestore';
import { marksCol, pageMetaRef, paperDoc, papersCol } from './db';

/**
 * The student's own papers, in Firestore.
 *
 * A paper is a document under the student's own uid, so the security rules can
 * say "your own, and nobody else's" in one line, and the server can still read
 * it with the service account when it needs to.
 */
export interface PaperRecord {
  id: string;
  code: string;
  year: number;
  session: string;
  component: string;
  title: string;
  /** Where the question paper lives in Cloud Storage. */
  sourcePath: string | null;
  /** Where the marked PDF lives in Cloud Storage. */
  exportPath: string | null;
  /** The mark scheme text, when the student brought one. */
  markSchemeText: string | null;
  markSchemeVersion: number;
  pageCount: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface MarkRun {
  id: string;
  paperId: string;
  page: number;
  spec: unknown;
  totalAwarded: number;
  totalMax: number;
  qa: unknown;
  exportPath: string | null;
  createdAt: number;
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function toPaper(id: string, data: Record<string, unknown> | undefined): PaperRecord {
  const row = data ?? {};
  return {
    id,
    code: String(row.code ?? ''),
    year: numberOr(row.year, 0),
    session: String(row.session ?? ''),
    component: String(row.component ?? ''),
    title: String(row.title ?? ''),
    sourcePath: typeof row.sourcePath === 'string' ? row.sourcePath : null,
    exportPath: typeof row.exportPath === 'string' ? row.exportPath : null,
    markSchemeText: typeof row.markSchemeText === 'string' ? row.markSchemeText : null,
    markSchemeVersion: numberOr(row.markSchemeVersion, 0),
    pageCount: typeof row.pageCount === 'number' ? row.pageCount : null,
    createdAt: numberOr(row.createdAt, 0),
    updatedAt: numberOr(row.updatedAt, 0),
  };
}

export async function getPaper(userId: string, paperId: string): Promise<PaperRecord | null> {
  const snapshot = await paperDoc(userId, paperId).get();
  if (!snapshot.exists) return null;
  return toPaper(snapshot.id, snapshot.data());
}

export async function listPapers(userId: string): Promise<PaperRecord[]> {
  const snapshot = await papersCol(userId).get();
  return snapshot.docs.map((doc) => toPaper(doc.id, doc.data()));
}

/** The ink version of a page. The mark route refuses a stale one. */
export async function getInkVersion(userId: string, paperId: string, page: number): Promise<number> {
  const snapshot = await pageMetaRef(userId, paperId, page).get();
  if (!snapshot.exists) return 0;
  return numberOr(snapshot.get('version'), 0);
}

export async function saveMarkRun(input: {
  id: string;
  paperId: string;
  userId: string;
  pageNo: number;
  spec: unknown;
  totalAwarded: number;
  totalMax: number;
  qa: unknown;
}): Promise<void> {
  await marksCol(input.userId, input.paperId).doc(input.id).set({
    page: input.pageNo,
    spec: input.spec,
    totalAwarded: input.totalAwarded,
    totalMax: input.totalMax,
    qa: input.qa,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function setRunExport(
  userId: string,
  paperId: string,
  runId: string,
  exportPath: string,
): Promise<void> {
  await marksCol(userId, paperId).doc(runId).set(
    { exportPath, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

export async function getMarkRun(
  userId: string,
  paperId: string,
  runId: string,
): Promise<MarkRun | null> {
  const snapshot = await marksCol(userId, paperId).doc(runId).get();
  if (!snapshot.exists) return null;
  const row = snapshot.data() ?? {};
  const created = row.createdAt as Timestamp | undefined;
  return {
    id: snapshot.id,
    paperId,
    page: numberOr(row.page, 0),
    spec: row.spec ?? null,
    totalAwarded: numberOr(row.totalAwarded, 0),
    totalMax: numberOr(row.totalMax, 0),
    qa: row.qa ?? null,
    exportPath: typeof row.exportPath === 'string' ? row.exportPath : null,
    createdAt: created && typeof created.toMillis === 'function' ? created.toMillis() : 0,
  };
}

/** The run a claim produced, if it produced one. */
export async function getMarkRunByClaim(
  userId: string,
  paperId: string,
  claimId: string,
): Promise<MarkRun | null> {
  const { claimsCol } = await import('./db');
  const claim = await claimsCol(userId).doc(claimId).get();
  if (!claim.exists) return null;
  const runId = claim.get('runId');
  if (typeof runId !== 'string' || runId.length === 0) return null;
  return getMarkRun(userId, paperId, runId);
}
