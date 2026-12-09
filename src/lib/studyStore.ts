"use client";

import Dexie, { liveQuery, type Table } from "dexie";
import { collection, doc, getDocsFromServer, onSnapshot, setDoc } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";
import { db as firestore } from "./firebase";

export const recordKinds = ["card", "review", "mistake", "bookmark", "session", "objective", "exam", "coursework", "paperAttempt"] as const;
export type RecordKind = typeof recordKinds[number];
export type StudyRecord = { key:string; id:string; owner:string; kind:RecordKind; updatedAt:number; deleted:boolean; data:Record<string,unknown> };
type QueueItem = {key:string;owner:string;record:StudyRecord};
export type WorkImage = {id:string;owner:string;createdAt:number;blob:Blob;name:string;linkedId?:string;width?:number;height?:number};
export type SavedPaper = {id:string;owner:string;subjectId:string;name:string;blob:Blob;size:number;createdAt:number};
export type RecordWrite = {kind:RecordKind;data:Record<string,unknown>;id?:string};
class StudyDatabase extends Dexie {
  records!:Table<StudyRecord,string>;
  outbox!:Table<QueueItem,string>;
  // Compound keys keep identical portable IDs isolated between accounts on one device.
  imagesByOwner!:Table<WorkImage,[string,string]>;
  papersByOwner!:Table<SavedPaper,[string,string]>;
  constructor() {
    super("y-paper-v3");
    this.version(1).stores({records:"&key,owner,kind,updatedAt",outbox:"&key,owner",images:"&id,owner,createdAt"});
    this.version(2).stores({records:"&key,owner,kind,updatedAt",outbox:"&key,owner",images:"&id,owner,createdAt",papers:"&id,owner,subjectId,createdAt"});
    // IndexedDB cannot change a primary key in place. Copy the old tables atomically
    // before removing them so existing local photos and papers survive the upgrade.
    this.version(3).stores({imagesByOwner:"&[owner+id],owner,id,createdAt",papersByOwner:"&[owner+id],owner,id,subjectId,createdAt"}).upgrade(async tx => {
      const [images,papers] = await Promise.all([tx.table("images").toArray(),tx.table("papers").toArray()]);
      if (images.length) await tx.table("imagesByOwner").bulkPut(images);
      if (papers.length) await tx.table("papersByOwner").bulkPut(papers);
    });
    this.version(4).stores({images:null,papers:null});
  }
}
export const studyDB = new StudyDatabase();
const makeKey = (owner:string, kind:RecordKind, id:string) => `${owner}:${kind}:${id}`;
const flushing = new Map<string, Promise<void>>();
const flushAgain = new Set<string>();

/** Drain until empty: writes arriving during a network request must not be stranded. */
async function drain(owner:string) {
  if (!firestore) return;
  while (typeof navigator !== "undefined" && navigator.onLine) {
    const entries = await studyDB.outbox.where("owner").equals(owner).toArray();
    if (!entries.length) break;
    for (const entry of entries) {
      const { record } = entry;
      await setDoc(doc(firestore, "users", owner, "studyV3", `${record.kind}_${record.id}`), {
        id:record.id, kind:record.kind, updatedAt:record.updatedAt, deleted:record.deleted, data:record.data,
      });
      // Delete only exactly the generation just acknowledged, never a newer local edit.
      await studyDB.transaction("rw", studyDB.outbox, async () => {
        const latest = await studyDB.outbox.get(entry.key);
        if (latest?.record.updatedAt === record.updatedAt) await studyDB.outbox.delete(entry.key);
      });
    }
  }
}
export function requestStudySync(owner:string):Promise<void> {
  if (owner === "guest" || !firestore || typeof navigator === "undefined" || !navigator.onLine) return Promise.resolve();
  const existing = flushing.get(owner);
  if (existing) { flushAgain.add(owner); return existing; }
  const promise = drain(owner).catch(error => { console.warn("Study data remains queued for sync", error); }).finally(() => {
    flushing.delete(owner);
    if (flushAgain.delete(owner)) void requestStudySync(owner);
  });
  flushing.set(owner, promise);
  return promise;
}

/** A batch is committed locally, including its outbox entries, in a single transaction. */
export async function putRecords(owner:string, writes:RecordWrite[]):Promise<string[]> {
  const ids = writes.map(write => write.id ?? crypto.randomUUID());
  await studyDB.transaction("rw", studyDB.records, studyDB.outbox, async () => {
    for (const [index, write] of writes.entries()) {
      const id = ids[index];
      if (!/^[A-Za-z0-9_-]{1,160}$/.test(id) || !recordKinds.includes(write.kind)) throw new Error("Invalid study record identifier");
      const key = makeKey(owner, write.kind, id);
      const previous = await studyDB.records.get(key);
      const record:StudyRecord = {key, id, owner, kind:write.kind, updatedAt:Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1), deleted:false, data:write.data};
      await studyDB.records.put(record);
      if (owner !== "guest") await studyDB.outbox.put({key,owner,record});
    }
  });
  void requestStudySync(owner);
  return ids;
}
export async function putRecord(owner:string, kind:RecordKind, data:Record<string,unknown>, id?:string):Promise<string> {
  return (await putRecords(owner, [{kind,data,id}]))[0];
}
export async function removeRecord(record:StudyRecord) {
  await studyDB.transaction("rw", studyDB.records, studyDB.outbox, async () => {
    const latest = await studyDB.records.get(record.key);
    if (!latest) return;
    const next = {...latest, updatedAt:Math.max(Date.now(), latest.updatedAt + 1), deleted:true};
    await studyDB.records.put(next);
    if (record.owner !== "guest") await studyDB.outbox.put({key:record.key,owner:record.owner,record:next});
  });
  void requestStudySync(record.owner);
}

/** Never let a remote snapshot overwrite a local edit which has not been acknowledged. */
export async function mergeRemoteRecord(owner:string, data:Omit<StudyRecord,"key"|"owner">) {
  if (!data.id || !recordKinds.includes(data.kind) || typeof data.updatedAt !== "number" || !data.data || typeof data.data !== "object") return;
  const key = makeKey(owner,data.kind,data.id);
  await studyDB.transaction("rw", studyDB.records, studyDB.outbox, async () => {
    if (await studyDB.outbox.get(key)) return;
    const local = await studyDB.records.get(key);
    if (!local || local.updatedAt < data.updatedAt) await studyDB.records.put({...data,key,owner});
  });
}

/** Account-scoped IndexedDB cache is the first write; Firestore is a retryable mirror. */
export function useStudyRecords(owner:string) {
  const [records,setRecords] = useState<StudyRecord[]>([]);
  const [error,setError] = useState("");
  const [pending,setPending] = useState(0);
  useEffect(() => {
    setRecords([]); setError("");
    const sub = liveQuery(() => studyDB.records.where("owner").equals(owner).toArray()).subscribe({next:items => setRecords(items.filter(item => !item.deleted)),error:() => setError("This device could not open its study storage.")});
    const queued = liveQuery(() => studyDB.outbox.where("owner").equals(owner).count()).subscribe({next:setPending,error:() => {}});
    const online = () => void requestStudySync(owner);
    window.addEventListener("online",online); void requestStudySync(owner);
    let unsubscribe = () => {};
    if (owner !== "guest" && firestore) {
      unsubscribe = onSnapshot(collection(firestore,"users",owner,"studyV3"), snapshot => {
        void Promise.all(snapshot.docs.map(remote => mergeRemoteRecord(owner, remote.data() as Omit<StudyRecord,"key"|"owner">)))
          .catch(() => setError("Account data could not be saved to this device."));
      }, () => setError("Account sync is unavailable. Your new study data stays on this device until it can sync."));
    }
    return () => {sub.unsubscribe();queued.unsubscribe();unsubscribe();window.removeEventListener("online",online);};
  }, [owner]);
  const put = useCallback((kind:RecordKind, data:Record<string,unknown>, id?:string) => putRecord(owner,kind,data,id), [owner]);
  const putMany = useCallback((writes:RecordWrite[]) => putRecords(owner,writes), [owner]);
  return {records,error,pending,put,putMany,remove:removeRecord};
}

/** Copy guest records only when no account copy already exists; never reset a newer review. */
export async function claimGuestRecords(owner:string) {
  if (!firestore) throw new Error("Account sync is unavailable");
  const [entries, local, remote] = await Promise.all([
    studyDB.records.where("owner").equals("guest").toArray(),
    studyDB.records.where("owner").equals(owner).toArray(),
    getDocsFromServer(collection(firestore,"users",owner,"studyV3")),
  ]);
  const present = new Set(local.map(item => `${item.kind}_${item.id}`));
  remote.docs.forEach(item => present.add(item.id));
  const writes = entries.filter(entry => !entry.deleted && !present.has(`${entry.kind}_${entry.id}`)).map(entry => ({kind:entry.kind,id:entry.id,data:entry.data}));
  if (writes.length) await putRecords(owner,writes);
  // Guest originals remain on this device; sign-in never silently deletes them.
}
