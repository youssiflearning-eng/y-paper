import { FieldValue, Timestamp, type CollectionReference, type DocumentReference } from 'firebase-admin/firestore';
import { adminDb, isAdminConfigured } from './firebase/server';

/**
 * The Firestore layout.
 *
 *   users/{uid}                                        the student's record
 *   users/{uid}/papers/{paperId}                       a paper the student brought
 *   users/{uid}/papers/{paperId}/pages/{n}/ops/{opId}  ink, append only
 *   users/{uid}/papers/{paperId}/pages/{n}/meta        the page's ink version
 *   users/{uid}/papers/{paperId}/marks/{runId}         a marking run
 *   users/{uid}/quota/claims/{claimId}                 a live page claim
 *   users/{uid}/quota/releases/{claimId}               a claim that was refunded
 *   users/{uid}/audit/{actionId}                       owner overrides and the like
 *
 * Everything a student owns hangs off their own uid, so the security rules can
 * say "your own, and nobody else's" in one line.
 */

export class AdminUnavailableError extends Error {
  constructor() {
    super('the Firebase service account is not configured on this deployment');
    this.name = 'AdminUnavailableError';
  }
}

/** True when the privileged writes are possible on this deployment. */
export function adminReady(): boolean {
  return isAdminConfigured();
}

export function db() {
  if (!isAdminConfigured()) throw new AdminUnavailableError();
  return adminDb();
}

export function userDoc(uid: string): DocumentReference {
  return adminDb().collection('users').doc(uid);
}

export function papersCol(uid: string): CollectionReference {
  return adminDb().collection(`users/${uid}/papers`);
}

export function paperDoc(uid: string, paperId: string): DocumentReference {
  return papersCol(uid).doc(paperId);
}

export function pageCol(uid: string, paperId: string): CollectionReference {
  return adminDb().collection(`users/${uid}/papers/${paperId}/pages`);
}

export function pageDoc(uid: string, paperId: string, page: number): DocumentReference {
  return pageCol(uid, paperId).doc(String(page));
}

export function opsCol(uid: string, paperId: string, page: number): CollectionReference {
  return adminDb().collection(`users/${uid}/papers/${paperId}/pages/${page}/ops`);
}

/** The page document itself carries the ink version. */
export function pageMetaRef(uid: string, paperId: string, page: number): DocumentReference {
  return pageDoc(uid, paperId, page);
}

export function marksCol(uid: string, paperId: string): CollectionReference {
  return adminDb().collection(`users/${uid}/papers/${paperId}/marks`);
}

export function claimsCol(uid: string): CollectionReference {
  return adminDb().collection(`users/${uid}/quota/claims`);
}

export function releasesCol(uid: string): CollectionReference {
  return adminDb().collection(`users/${uid}/quota/releases`);
}

export function auditCol(uid: string): CollectionReference {
  return adminDb().collection(`users/${uid}/audit`);
}

export { FieldValue, Timestamp };
