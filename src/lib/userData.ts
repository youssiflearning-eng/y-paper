import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from "firebase/firestore";
import { db } from "./firebase";

/**
 * Per-user cloud data layer. All paths are nested under users/{uid};
 * firestore.rules enforces that only that signed-in UID can access them.
 */
export type StudentPreferences = {
  board: "cambridge";
  level: "igcse";
  subjects: string[];
  tiers: Record<string, "Core" | "Extended" | "undecided" | "Not applicable">;
  examSession: "feb-march" | "may-june" | "oct-nov";
  examYear: number;
  examDates: Record<string, string>;
  targetGrades: Record<string, string>;
  remindersEnabled: boolean;
  zone?: string;
  minutesPerDay?: number;
  studyDays?: number[];
  setupComplete: true;
};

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
  answerText?: string;
  score: number;
  total: number;
  correct: boolean;
};

export type Attempt = AttemptInput & {
  id: string;
  createdAt: Timestamp | null;
};

export type TopicProgress = {
  id: string;
  subjectId: string;
  topic: string;
  completed: boolean;
  updatedAt: Timestamp | null;
};

export type StudyNote = {
  id: string;
  subject: string;
  topic: string;
  text: string;
  createdAt: Timestamp | null;
};

export type StudyPlanItem = {
  id: string;
  subjectId: string;
  topic: string;
  dueDate: string;
  minutes: number;
  completed: boolean;
  createdAt: Timestamp | null;
};

function requireDb() {
  if (!db) throw new Error("Firebase is not configured.");
  return db;
}

const PREFERENCES_CACHE_PREFIX = "y-paper:preferences:";

/** A tiny per-account cache makes repeat visits usable before Firestore reconnects. */
export function readCachedStudentPreferences(uid: string): StudentPreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${PREFERENCES_CACHE_PREFIX}${uid}`);
    return raw ? readStudentPreferences(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function cacheStudentPreferences(uid: string, preferences: StudentPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${PREFERENCES_CACHE_PREFIX}${uid}`, JSON.stringify(preferences));
  } catch {
    // Storage may be disabled or full; cloud sync remains the source of truth.
  }
}

export function clearCachedStudentPreferences(uid: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(`${PREFERENCES_CACHE_PREFIX}${uid}`);
  } catch {
    // Storage may be unavailable; ignore it.
  }
}

export async function ensureUserDoc(
  uid: string,
  profile: { displayName?: string | null; email?: string | null; photoURL?: string | null },
): Promise<StudentPreferences | null> {
  const firestore = requireDb();
  const ref = doc(firestore, "users", uid);
  const snapshot = await getDoc(ref);
  if (!snapshot.exists()) {
    await setDoc(ref, {
      displayName: profile.displayName ?? "",
      email: profile.email ?? "",
      photoURL: profile.photoURL ?? "",
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    }, { merge: true });
    return null;
  }
  // The profile read also contains preferences: do not perform a second network round-trip
  // before showing the app. Refresh activity in the background so it cannot delay setup.
  void setDoc(ref, { lastActiveAt: serverTimestamp() }, { merge: true }).catch((error) => {
    console.warn("Y-Paper activity timestamp update failed", error);
  });
  return readStudentPreferences(snapshot.data()?.preferences);
}

function readStudentPreferences(value: unknown): StudentPreferences | null {
  const saved = value as Partial<StudentPreferences> | undefined;
  if (!saved?.setupComplete || !saved.subjects?.length) return null;
  const session = saved.examSession;
  const validSession = session === "feb-march" || session === "may-june" || session === "oct-nov" ? session : "may-june";
  return {
    board: "cambridge",
    level: "igcse",
    subjects: saved.subjects,
    tiers: saved.tiers ?? {},
    examSession: validSession,
    examYear: saved.examYear ?? new Date().getFullYear(),
    examDates: saved.examDates ?? {},
    targetGrades: saved.targetGrades ?? {},
    remindersEnabled: saved.remindersEnabled ?? false,
    zone: saved.zone ?? "",
    minutesPerDay: saved.minutesPerDay ?? 25,
    studyDays: saved.studyDays ?? [1, 2, 3, 4, 5],
    setupComplete: true,
  };
}

export async function getStudentPreferences(uid: string): Promise<StudentPreferences | null> {
  const snapshot = await getDoc(doc(requireDb(), "users", uid));
  return readStudentPreferences(snapshot.data()?.preferences);
}

export async function saveStudentPreferences(uid: string, preferences: StudentPreferences): Promise<void> {
  await setDoc(doc(requireDb(), "users", uid), { preferences, lastActiveAt: serverTimestamp() }, { merge: true });
}

export async function recordAttempt(uid: string, attempt: AttemptInput): Promise<void> {
  const firestore = requireDb();
  await addDoc(collection(firestore, "users", uid, "attempts"), {
    ...attempt,
    createdAt: serverTimestamp(),
  });
}

export async function getRecentAttempts(uid: string, count = 10): Promise<Attempt[]> {
  const firestore = requireDb();
  const q = query(
    collection(firestore, "users", uid, "attempts"),
    orderBy("createdAt", "desc"),
    limit(count),
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Attempt, "id">) }));
}

export function subscribeRecentAttempts(
  uid: string,
  onData: (attempts: Attempt[]) => void,
  onError: (error: Error) => void,
): () => void {
  const firestore = requireDb();
  const q = query(
    collection(firestore, "users", uid, "attempts"),
    orderBy("createdAt", "desc"),
    limit(12),
  );
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Attempt, "id">) }))),
    onError,
  );
}

export async function saveSubjectProgress(
  uid: string,
  subject: string,
  progress: Record<string, { questionsDone: number; correct: number; bestMark: number }>,
): Promise<void> {
  const firestore = requireDb();
  await setDoc(
    doc(firestore, "users", uid, "progress", subject),
    { topics: progress, updatedAt: serverTimestamp() },
    { merge: true },
  );
}

export async function getSubjectProgress(
  uid: string,
  subject: string,
): Promise<Record<string, { questionsDone: number; correct: number; bestMark: number }> | null> {
  const firestore = requireDb();
  const snapshot = await getDoc(doc(firestore, "users", uid, "progress", subject));
  if (!snapshot.exists()) return null;
  return (snapshot.data().topics as Record<string, { questionsDone: number; correct: number; bestMark: number }>) ?? null;
}

export function subscribeTopicProgress(
  uid: string,
  onData: (items: TopicProgress[]) => void,
  onError: (error: Error) => void,
): () => void {
  const firestore = requireDb();
  return onSnapshot(
    collection(firestore, "users", uid, "topicProgress"),
    (snapshot) => onData(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TopicProgress, "id">) }))),
    onError,
  );
}

export async function setTopicCompleted(
  uid: string,
  subjectId: string,
  topic: string,
  completed: boolean,
): Promise<void> {
  const firestore = requireDb();
  const slug = topic.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  await setDoc(
    doc(firestore, "users", uid, "topicProgress", `${subjectId}-${slug}`),
    { subjectId, topic, completed, updatedAt: serverTimestamp() },
  );
}

export function subscribeStudyPlan(
  uid: string,
  onData: (items: StudyPlanItem[]) => void,
  onError: (error: Error) => void,
): () => void {
  const firestore = requireDb();
  const q = query(collection(firestore, "users", uid, "studyPlan"), orderBy("dueDate", "asc"), limit(200));
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyPlanItem, "id">) }))),
    onError,
  );
}

export async function addStudyPlanItem(
  uid: string,
  item: Omit<StudyPlanItem, "id" | "createdAt" | "completed">,
): Promise<void> {
  await addDoc(collection(requireDb(), "users", uid, "studyPlan"), {
    ...item,
    completed: false,
    createdAt: serverTimestamp(),
  });
}

export async function setStudyPlanItemCompleted(uid: string, itemId: string, completed: boolean): Promise<void> {
  await setDoc(doc(requireDb(), "users", uid, "studyPlan", itemId), { completed }, { merge: true });
}

export async function deleteStudyPlanItem(uid: string, itemId: string): Promise<void> {
  await deleteDoc(doc(requireDb(), "users", uid, "studyPlan", itemId));
}

export function subscribeStudyNotes(
  uid: string,
  onData: (notes: StudyNote[]) => void,
  onError: (error: Error) => void,
): () => void {
  const firestore = requireDb();
  const q = query(collection(firestore, "users", uid, "mistakes"), orderBy("createdAt", "desc"), limit(100));
  return onSnapshot(
    q,
    (snapshot) => onData(snapshot.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudyNote, "id">) }))),
    onError,
  );
}

export async function addStudyNote(
  uid: string,
  note: Omit<StudyNote, "id" | "createdAt">,
): Promise<void> {
  const firestore = requireDb();
  await addDoc(collection(firestore, "users", uid, "mistakes"), {
    ...note,
    createdAt: serverTimestamp(),
  });
}

export async function deleteStudyNote(uid: string, noteId: string): Promise<void> {
  const firestore = requireDb();
  await deleteDoc(doc(firestore, "users", uid, "mistakes", noteId));
}

/** Explicitly copy on-device work into the signed-in account, keeping stable IDs for safe retries. */
export async function migrateGuestData(uid:string, guest:import("./guestData").GuestData):Promise<void> {
  const firestore = requireDb();
  const groups = [
    {name:"attempts",items:guest.attempts},
    {name:"mistakes",items:guest.notes},
    {name:"studyPlan",items:guest.plan},
    {name:"topicProgress",items:guest.topicProgress},
  ];
  for (const group of groups) {
    if (!group.items.length) continue;
    const existing = await getDocsFromServer(collection(firestore,"users",uid,group.name));
    const docs = new Map(existing.docs.map(item => [item.id,item.data()]));
    for (const item of group.items) {
      const {id,...data} = item;
      const prior = docs.get(id);
      // For deterministic topic IDs, use the newest explicit change; for random IDs,
      // an existing account record wins so a later account edit is never reset.
      if (prior) {
        if (group.name !== "topicProgress") continue;
        const localTime = "updatedAt" in item && item.updatedAt ? item.updatedAt.toMillis() : 0;
        const remoteTime = prior.updatedAt?.toMillis?.() ?? 0;
        if (remoteTime >= localTime) continue;
      }
      await setDoc(doc(firestore,"users",uid,group.name,id),data,{merge:true});
    }
  }
  if (guest.progress?.length) {
    const existing = await getDocsFromServer(collection(firestore,"users",uid,"progress"));
    const ids = new Set(existing.docs.map(item=>item.id));
    for (const item of guest.progress) if (!ids.has(item.id)) await setDoc(doc(firestore,"users",uid,"progress",item.id),item.data);
  }
}
