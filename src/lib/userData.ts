import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";

/**
 * Per-user cloud data layer.
 *
 * Every document lives under `users/{uid}/...`, and the Firestore
 * security rules (see firestore.rules) only let the signed-in owner
 * read or write their own subtree. That is what makes data isolated
 * per account and synced across devices: sign in anywhere, same data.
 *
 * Layout:
 *   users/{uid}                    profile + createdAt + lastActiveAt
 *   users/{uid}/attempts/{id}      one doc per answered question
 *   users/{uid}/progress/{subject} per-subject topic progress
 *   users/{uid}/mistakes/{id}      mistake notebook entries
 *   users/{uid}/streak/current     daily streak state
 */

export type UserProfile = {
  displayName: string;
  email: string;
  photoURL: string;
  createdAt: Timestamp | null;
  lastActiveAt: Timestamp | null;
};

export type AttemptInput = {
  subject: string;
  topic: string;
  questionId?: string;
  score: number;
  total: number;
  correct: boolean;
};

export type Attempt = AttemptInput & {
  id: string;
  createdAt: Timestamp | null;
};

/** Creates the user's profile doc on first sign-in, touches it after. */
export async function ensureUserDoc(
  uid: string,
  profile: { displayName?: string | null; email?: string | null; photoURL?: string | null },
): Promise<void> {
  if (!db) return;
  const ref = doc(db, "users", uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, {
      displayName: profile.displayName ?? "",
      email: profile.email ?? "",
      photoURL: profile.photoURL ?? "",
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } else {
    await setDoc(ref, { lastActiveAt: serverTimestamp() }, { merge: true });
  }
}

/** Saves one answered question to the student's attempt history. */
export async function recordAttempt(uid: string, attempt: AttemptInput): Promise<void> {
  if (!db) return;
  await addDoc(collection(db, "users", uid, "attempts"), {
    ...attempt,
    createdAt: serverTimestamp(),
  });
}

/** Latest attempts, newest first — feeds "recent marks". */
export async function getRecentAttempts(uid: string, count = 10): Promise<Attempt[]> {
  if (!db) return [];
  const q = query(
    collection(db, "users", uid, "attempts"),
    orderBy("createdAt", "desc"),
    limit(count),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({
    id: d.id,
    ...(d.data() as Omit<Attempt, "id">),
  }));
}

/** Saves per-subject topic progress (questions done, marks, best). */
export async function saveSubjectProgress(
  uid: string,
  subject: string,
  progress: Record<string, { questionsDone: number; correct: number; bestMark: number }>,
): Promise<void> {
  if (!db) return;
  await setDoc(
    doc(db, "users", uid, "progress", subject),
    { topics: progress, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

/** Reads per-subject topic progress back. */
export async function getSubjectProgress(
  uid: string,
  subject: string,
): Promise<Record<string, { questionsDone: number; correct: number; bestMark: number }> | null> {
  if (!db) return null;
  const snapshot = await getDoc(doc(db, "users", uid, "progress", subject));
  if (!snapshot.exists()) return null;
  const data = snapshot.data();
  return (data.topics as Record<string, { questionsDone: number; correct: number; bestMark: number }>) ?? null;
}
