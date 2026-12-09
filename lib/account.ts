import type { DocumentReference } from 'firebase-admin/firestore';
import { adminAuth, adminDb, adminStorage } from './firebase/server';

/**
 * Deleting a student, properly.
 *
 * This runs on the server with the service account, and that matters twice
 * over:
 *
 *   - the marking runs and the quota ledger are written by the server and the
 *     rules say the browser may not write them, so a delete from the browser
 *     would be refused halfway through;
 *   - the student's own sign-in is a Firebase Auth record, and only the server
 *     may remove it.
 *
 * Everything that belongs to the student goes: the papers, the ink, the marks,
 * the ledger, the files in Cloud Storage, and the sign-in itself.
 */

async function deleteSubcollection(parent: DocumentReference, name: string): Promise<number> {
  const snapshot = await parent.collection(name).get();
  let removed = 0;
  for (const doc of snapshot.docs) {
    await doc.ref.delete();
    removed += 1;
  }
  return removed;
}

async function deletePaperTree(userId: string, paperId: string): Promise<void> {
  const paper = adminDb().doc(`users/${userId}/papers/${paperId}`);

  const pages = await paper.collection('pages').get();
  for (const page of pages.docs) {
    await deleteSubcollection(page.ref, 'ops');
    await page.ref.delete();
  }
  await deleteSubcollection(paper, 'marks');
  await paper.delete();
}

/** Remove the student's records from Firestore: papers, ink, marks, ledger. */
export async function deleteStudentRecords(userId: string): Promise<void> {
  const root = adminDb().doc(`users/${userId}`);

  const papers = await root.collection('papers').get();
  for (const paper of papers.docs) {
    await deletePaperTree(userId, paper.id);
  }
  await deleteSubcollection(root, 'quotaClaims');
  await deleteSubcollection(root, 'audit');
  await root.delete();
}

/** Remove every trace of the student: the records, the files and the sign-in. */
export async function deleteAccountData(userId: string): Promise<void> {
  await deleteStudentRecords(userId);

  // the files: the question paper, the mark scheme, the marked PDF
  try {
    const bucket = adminStorage().bucket();
    const [files] = await bucket.getFiles({ prefix: `users/${userId}/` });
    await Promise.all(files.map((file) => file.delete()));
  } catch (error) {
    // the files may already be gone; the account is still deleted
    console.error('[account] the files could not be removed:', (error as Error).message);
  }

  // and the sign-in itself
  try {
    await (await adminAuth()).deleteUser(userId);
  } catch (error) {
    const code = (error as { code?: string }).code ?? '';
    if (!code.includes('not-found')) {
      console.error('[account] the sign-in could not be removed:', (error as Error).message);
      throw error;
    }
  }
}
