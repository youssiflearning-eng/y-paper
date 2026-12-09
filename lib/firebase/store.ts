import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { deleteObject, getBytes, ref, uploadBytes } from 'firebase/storage';
import { firestore, storage } from './client';
import type { MarkingSpec } from '@/lib/marking/schema';

/**
 * The student's own data, written by the browser against the security rules.
 *
 * The ink, the paper record and the files belong to the student, so the browser
 * writes them directly. The server only reads them, and only for the things it
 * must be the record of: the quota ledger and the marking runs.
 */
export interface InkOp {
  id?: string;
  kind: string;
  points?: [number, number][];
  color?: string;
  width?: number;
}

export interface PaperMeta {
  code: string;
  year: number;
  session: string;
  component: string;
  title: string;
  sourcePath: string | null;
  markSchemeText: string | null;
  markSchemeVersion: number;
  pageCount: number | null;
}

export function paperDocPath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}`;
}

export function pageMetaPath(uid: string, paperId: string, page: number): string {
  return `users/${uid}/papers/${paperId}/pages/${page}`;
}

export function opsPath(uid: string, paperId: string, page: number): string {
  return `users/${uid}/papers/${paperId}/pages/${page}/ops`;
}

export function marksPath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/marks`;
}

export function sourceStoragePath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/source.pdf`;
}

export function markSchemeStoragePath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/mark-scheme.pdf`;
}

export function exportStoragePath(uid: string, paperId: string): string {
  return `users/${uid}/papers/${paperId}/export.pdf`;
}

/** The paper record the student owns. */
export async function loadPaper(uid: string, paperId: string): Promise<PaperMeta | null> {
  const snapshot = await getDoc(doc(firestore(), paperDocPath(uid, paperId)));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as DocumentData;
  return {
    code: String(data.code ?? ''),
    year: Number(data.year ?? 0),
    session: String(data.session ?? ''),
    component: String(data.component ?? ''),
    title: String(data.title ?? ''),
    sourcePath: typeof data.sourcePath === 'string' ? data.sourcePath : null,
    markSchemeText: typeof data.markSchemeText === 'string' ? data.markSchemeText : null,
    markSchemeVersion: Number(data.markSchemeVersion ?? 0),
    pageCount: typeof data.pageCount === 'number' ? data.pageCount : null,
  };
}

export async function savePaper(uid: string, paperId: string, meta: PaperMeta): Promise<void> {
  await setDoc(
    doc(firestore(), paperDocPath(uid, paperId)),
    { ...meta, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function listPapers(uid: string): Promise<{ id: string; meta: PaperMeta }[]> {
  const snapshot = await getDocs(collection(firestore(), `users/${uid}/papers`));
  return snapshot.docs.map((docSnapshot: QueryDocumentSnapshot<DocumentData>) => {
    const data = docSnapshot.data();
    return {
      id: docSnapshot.id,
      meta: {
        code: String(data.code ?? ''),
        year: Number(data.year ?? 0),
        session: String(data.session ?? ''),
        component: String(data.component ?? ''),
        title: String(data.title ?? ''),
        sourcePath: typeof data.sourcePath === 'string' ? data.sourcePath : null,
        markSchemeText: typeof data.markSchemeText === 'string' ? data.markSchemeText : null,
        markSchemeVersion: Number(data.markSchemeVersion ?? 0),
        pageCount: typeof data.pageCount === 'number' ? data.pageCount : null,
      },
    };
  });
}

/** The ink of one page, and the page's version. */
export async function loadInk(
  uid: string,
  paperId: string,
  page: number,
): Promise<{ ops: InkOp[]; version: number }> {
  const [metaSnapshot, opsSnapshot] = await Promise.all([
    getDoc(doc(firestore(), pageMetaPath(uid, paperId, page))),
    getDocs(collection(firestore(), opsPath(uid, paperId, page))),
  ]);
  const ops: InkOp[] = opsSnapshot.docs.map((docSnapshot) => {
    const data = docSnapshot.data();
    return {
      id: docSnapshot.id,
      kind: String(data.kind ?? 'stroke'),
      points: Array.isArray(data.points) ? (data.points as [number, number][]) : undefined,
      color: typeof data.color === 'string' ? data.color : undefined,
      width: typeof data.width === 'number' ? data.width : undefined,
    };
  });
  const version = metaSnapshot.exists()
    ? Number((metaSnapshot.data() as DocumentData).version ?? 0)
    : 0;
  return { ops, version };
}

/**
 * Append ink to a page.
 *
 * The write and the version bump happen in one transaction, so the version the
 * server sees always matches the ink that is stored.
 */
export async function appendInk(
  uid: string,
  paperId: string,
  page: number,
  ops: InkOp[],
): Promise<number> {
  if (ops.length === 0) {
    const snapshot = await getDoc(doc(firestore(), pageMetaPath(uid, paperId, page)));
    return snapshot.exists() ? Number((snapshot.data() as DocumentData).version ?? 0) : 0;
  }
  const database = firestore();
  let version = 0;
  await runTransaction(database, async (tx) => {
    const metaRef = doc(database, pageMetaPath(uid, paperId, page));
    const snapshot = await tx.get(metaRef);
    const current = snapshot.exists()
      ? Number((snapshot.data() as DocumentData).version ?? 0)
      : 0;
    version = current + 1;
    for (const op of ops) {
      const opId = op.id ?? `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      tx.set(
        doc(database, opsPath(uid, paperId, page), opId),
        {
          kind: op.kind,
          points: op.points ?? [],
          color: op.color ?? null,
          width: op.width ?? null,
          at: serverTimestamp(),
        },
        { merge: true },
      );
    }
    tx.set(metaRef, { version, updatedAt: serverTimestamp() }, { merge: true });
  });
  return version;
}

/** Upload one of the student's files. */
export async function uploadPaperFile(
  uid: string,
  paperId: string,
  file: File,
  kind: 'source' | 'mark-scheme',
): Promise<string> {
  const path =
    kind === 'source'
      ? sourceStoragePath(uid, paperId)
      : markSchemeStoragePath(uid, paperId);
  await uploadBytes(ref(storage(), path), file, { contentType: 'application/pdf' });
  return path;
}

/** The marked PDF, if the student has one. */
export async function downloadExport(uid: string, paperId: string): Promise<Blob | null> {
  try {
    const bytes = await getBytes(ref(storage(), exportStoragePath(uid, paperId)));
    return new Blob([bytes], { type: 'application/pdf' });
  } catch {
    return null;
  }
}

/** Delete one paper: its files, its ink, its marks and its record. */
export async function deletePaper(uid: string, paperId: string): Promise<void> {
  const meta = await loadPaper(uid, paperId);
  const pages = meta?.pageCount ?? 0;
  for (const path of [
    sourceStoragePath(uid, paperId),
    markSchemeStoragePath(uid, paperId),
    exportStoragePath(uid, paperId),
  ]) {
    try {
      await deleteObject(ref(storage(), path));
    } catch {
      // already gone
    }
  }
  for (let page = 1; page <= pages; page += 1) {
    const ops = await getDocs(collection(firestore(), opsPath(uid, paperId, page)));
    for (const op of ops.docs) await deleteDoc(op.ref);
    await deleteDoc(doc(firestore(), pageMetaPath(uid, paperId, page)));
  }
  const marks = await getDocs(collection(firestore(), marksPath(uid, paperId)));
  for (const mark of marks.docs) await deleteDoc(mark.ref);
  await deleteDoc(doc(firestore(), paperDocPath(uid, paperId)));
}

/** Delete the student: every paper, then the record. */
export async function deleteAccount(uid: string): Promise<void> {
  const papers = await listPapers(uid);
  for (const paper of papers) {
    await deletePaper(uid, paper.id);
  }
  await deleteDoc(doc(firestore(), `users/${uid}`));
}

/** The question paper, as a blob, straight out of Cloud Storage. */
export async function downloadSource(uid: string, paperId: string): Promise<Blob | null> {
  try {
    const bytes = await getBytes(ref(storage(), sourceStoragePath(uid, paperId)));
    return new Blob([bytes], { type: 'application/pdf' });
  } catch {
    return null;
  }
}

/** The marking runs of a paper, by page. */
export async function loadMarks(
  uid: string,
  paperId: string,
): Promise<Record<number, MarkingSpec>> {
  const snapshot = await getDocs(collection(firestore(), marksPath(uid, paperId)));
  const out: Record<number, MarkingSpec> = {};
  for (const docSnapshot of snapshot.docs) {
    const data = docSnapshot.data();
    const page = Number(data.page ?? 0);
    if (page > 0 && data.spec) out[page] = data.spec;
  }
  return out;
}
