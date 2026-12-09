"use client";

import { collection, doc, getDocFromServer, getDocsFromServer } from "firebase/firestore";
import { db as firestore } from "@/lib/firebase";
import { GUEST_KEY, readGuestData, type GuestData } from "@/lib/guestData";
import { recordKinds, studyDB, type RecordKind, type StudyRecord, type WorkImage, type SavedPaper } from "@/lib/studyStore";
import type { StudentPreferences } from "@/lib/userData";
import type JSZip from "jszip";

const MAX_ARCHIVE = 150 * 1024 * 1024;
const MAX_FILE = 30 * 1024 * 1024;
const safeId = (value:unknown):value is string => typeof value === "string" && /^[A-Za-z0-9_-]{1,160}$/.test(value);
type PortableRecord = Omit<StudyRecord,"owner"|"key">;
type ImageMeta = Omit<WorkImage,"owner"|"blob">;
type PaperMeta = Omit<SavedPaper,"owner"|"blob">;
type Backup = {
  schema:2; exportedAt:string; source:"guest"|"account"; preferences:StudentPreferences|null;
  legacy:{attempts:GuestData["attempts"];notes:GuestData["notes"];plan:GuestData["plan"];topicProgress:GuestData["topicProgress"];progress:NonNullable<GuestData["progress"]>};
  records:PortableRecord[]; images:ImageMeta[]; papers:PaperMeta[]; settings:unknown; timer:unknown; oldSessions:unknown;
};

function saveBlob(blob:Blob,name:string) {const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download=name;link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);}
function getJson(key:string):unknown {try {const value=localStorage.getItem(key);return value ? JSON.parse(value) : null;}catch{return null;}}

/** Exports only the active owner's records. Account export requires a complete server read. */
export async function exportWorkspace(owner:string):Promise<void> {
  const {default:JSZip} = await import("jszip");
  const [local,queued,images,papers] = await Promise.all([
    studyDB.records.where("owner").equals(owner).toArray(),
    studyDB.outbox.where("owner").equals(owner).toArray(),
    studyDB.imagesByOwner.where("owner").equals(owner).toArray(),
    studyDB.papersByOwner.where("owner").equals(owner).toArray(),
  ]);
  let preferences:StudentPreferences|null;
  let legacy:Backup["legacy"];
  const merged = new Map(local.map(record => [`${record.kind}_${record.id}`,record]));
  const pending = new Set(queued.map(item => item.key));
  if (owner === "guest") {
    const guest=readGuestData();preferences=guest.preferences;
    legacy={attempts:guest.attempts,notes:guest.notes,plan:guest.plan,topicProgress:guest.topicProgress,progress:guest.progress ?? []};
  } else {
    if (!firestore || !navigator.onLine) throw new Error("Connect to export the complete account, including older notes and attempts.");
    const db = firestore;
    const ref=doc(db,"users",owner);
    const [profile,...collections] = await Promise.all([
      getDocFromServer(ref),
      ...["attempts","mistakes","studyPlan","topicProgress","progress","studyV3"].map(name=>getDocsFromServer(collection(db,"users",owner,name))),
    ]);
    if (!profile.exists()) throw new Error("The account profile could not be read. Try again.");
    preferences=(profile.data().preferences ?? null) as StudentPreferences|null;
    const [attempts,notes,plan,topicProgress,progress,toolkit] = collections;
    legacy={
      attempts:attempts.docs.map(item=>({id:item.id,...item.data()})) as GuestData["attempts"],
      notes:notes.docs.map(item=>({id:item.id,...item.data()})) as GuestData["notes"],
      plan:plan.docs.map(item=>({id:item.id,...item.data()})) as GuestData["plan"],
      topicProgress:topicProgress.docs.map(item=>({id:item.id,...item.data()})) as GuestData["topicProgress"],
      progress:progress.docs.map(item=>({id:item.id,data:item.data()})),
    };
    for (const item of toolkit.docs) {
      const data=item.data() as Omit<StudyRecord,"key"|"owner">;
      if (!safeId(data.id) || !recordKinds.includes(data.kind)) continue;
      const localRecord=merged.get(item.id);
      if (!localRecord || (!pending.has(localRecord.key) && data.updatedAt > localRecord.updatedAt)) merged.set(item.id,{...data,owner,key:`${owner}:${data.kind}:${data.id}`});
    }
  }
  const totalBytes=[...images.map(image=>image.blob.size),...papers.map(paper=>paper.blob.size)].reduce((a,b)=>a+b,0);
  if (totalBytes>MAX_ARCHIVE) throw new Error("The local files exceed 150 MB. Remove some downloads before exporting.");
  const backup:Backup={schema:2,exportedAt:new Date().toISOString(),source:owner==="guest"?"guest":"account",preferences,legacy,
    records:[...merged.values()].filter(record=>!record.deleted).map(({owner:_owner,key:_key,...record})=>record),
    images:images.map(({owner:_owner,blob:_blob,...image})=>image),papers:papers.map(({owner:_owner,blob:_blob,...paper})=>paper),
    settings:getJson("y-paper:settings:v3"),timer:getJson(`y-paper:timer:${owner}`),oldSessions:getJson(`y-paper:sessions:${owner}`)};
  const zip=new JSZip();
  zip.file("data.json",JSON.stringify(backup,null,2));
  zip.file("README.txt","y-Paper workspace backup, schema 2. data.json contains your preferences, notes, plans, attempts and toolkit records. images/ and papers/ contain personal files from this device only. Cambridge materials are not hosted by y-Paper. Import into the on-device workspace, then sign in if you want to merge supported records into an account. Backups may contain private study data; store them safely.\n");
  for (const image of images) zip.file(`images/${image.id}.webp`,image.blob);
  for (const paper of papers) zip.file(`papers/${paper.id}.pdf`,paper.blob);
  saveBlob(await zip.generateAsync({type:"blob",compression:"DEFLATE",compressionOptions:{level:4}}),"y-paper-backup.zip");
}

const object = (value:unknown):value is Record<string,unknown> => !!value && typeof value === "object" && !Array.isArray(value);
const text = (value:unknown,max=4000):value is string => typeof value === "string" && value.length<=max;
const finite = (value:unknown):value is number => typeof value === "number" && Number.isFinite(value);
function validArray(value:unknown,max=10000):value is Array<Record<string,unknown>> {return Array.isArray(value)&&value.length<=max&&value.every(object);}
function uniqueKeys(items:Array<{id:string}>, label:string) {
  if (new Set(items.map(item=>item.id)).size !== items.length) throw new Error(`The ${label} section has duplicate IDs.`);
}
function validTimestamp(value:unknown) {
  return value == null || (object(value) && Number.isInteger(value.seconds) && Number(value.seconds)>=-62135596800 && Number(value.seconds)<=253402300799 && (value.nanoseconds===undefined || (Number.isInteger(value.nanoseconds) && Number(value.nanoseconds)>=0 && Number(value.nanoseconds)<1000000000)));
}
function validSettings(value:unknown) {
  return object(value) && ["100","115","130"].includes(String(value.textSize)) && typeof value.dyslexia==="boolean" && typeof value.contrast==="boolean" && ["system","0","1","2"].includes(String(value.motion)) && typeof value.transparency==="boolean" && ["en","ar"].includes(String(value.language));
}
function validTimer(value:unknown) {
  if (!object(value) || !safeId(value.id) || !safeId(value.subjectId) || !text(value.topic,1000) || !finite(value.minutes) || value.minutes<1 || value.minutes>1440 || !finite(value.remaining) || value.remaining<0 || value.remaining>value.minutes*60 || !Number.isInteger(value.remaining)) return false;
  if (!["running","examMode","complete","warned"].every(key=>typeof value[key]==="boolean") || !["endAt","startedAt","endedAt"].every(key=>value[key]===null || finite(value[key])) || (value.running && !finite(value.endAt))) return false;
  if (value.paperId!==null && !safeId(value.paperId)) return false;
  return text(value.score,10) && text(value.total,10) && validArray(value.questions,500) && value.questions.every(item=>safeId(item.id)&&text(item.number,100)&&text(item.scored,10)&&text(item.available,10));
}
function validPreferences(value:unknown):value is StudentPreferences {
  if (!object(value) || value.board!=="cambridge" || value.level!=="igcse" || value.setupComplete!==true || !Array.isArray(value.subjects) || value.subjects.length<1 || value.subjects.length>105 || !value.subjects.every(safeId) || new Set(value.subjects).size!==value.subjects.length) return false;
  if (!object(value.tiers) || !object(value.examDates) || !object(value.targetGrades)) return false;
  if (!Object.entries(value.tiers).every(([key,tier])=>safeId(key)&&["Core","Extended","undecided","Not applicable"].includes(String(tier)))) return false;
  if (!Object.entries(value.examDates).every(([key,date])=>safeId(key)&&text(date,10)&&(!date||/^\d{4}-\d{2}-\d{2}$/.test(date)))) return false;
  if (!Object.entries(value.targetGrades).every(([key,grade])=>safeId(key)&&text(grade,40))) return false;
  return ["feb-march","may-june","oct-nov"].includes(String(value.examSession)) && finite(value.examYear) && Number.isInteger(value.examYear) && value.examYear>=2000 && value.examYear<=2100 && typeof value.remindersEnabled==="boolean" && (value.zone===undefined || text(value.zone,16)) && (value.minutesPerDay===undefined || (finite(value.minutesPerDay)&&value.minutesPerDay>=0&&value.minutesPerDay<=1440)) && (value.studyDays===undefined || (Array.isArray(value.studyDays)&&value.studyDays.length<=7&&value.studyDays.every(day=>Number.isInteger(day)&&day>=0&&day<=6)));
}
function validateBackup(value:unknown):Backup {
  if (!object(value)) throw new Error("This is not a y-Paper backup.");
  const data=value as unknown as Backup;
  if (data.schema!==2 || !object(data.legacy) || !validArray(data.records) || !validArray(data.images,500) || !validArray(data.papers,500)) throw new Error("This backup version is not supported or is incomplete.");
  for (const key of ["attempts","notes","plan","topicProgress","progress"] as const) {
    if (!validArray(data.legacy[key]) || !data.legacy[key].every(item=>safeId(item.id))) throw new Error(`The ${key} section is invalid.`);
    uniqueKeys(data.legacy[key],key);
  }
  if (!data.legacy.attempts.every(item=>text(item.subject,160)&&text(item.topic,1000)&&finite(item.score)&&finite(item.total)&&item.total>0&&item.score>=0&&item.score<=item.total&&typeof item.correct==="boolean"&&validTimestamp(item.createdAt))) throw new Error("An attempt is invalid.");
  if (!data.legacy.notes.every(item=>text(item.subject,160)&&text(item.topic,1000)&&text(item.text)&&validTimestamp(item.createdAt))) throw new Error("A note is invalid.");
  if (!data.legacy.plan.every(item=>text(item.subjectId,160)&&text(item.topic,1000)&&text(item.dueDate,10)&&finite(item.minutes)&&item.minutes>0&&typeof item.completed==="boolean"&&validTimestamp(item.createdAt))) throw new Error("A plan entry is invalid.");
  if (!data.legacy.topicProgress.every(item=>text(item.subjectId,160)&&text(item.topic,1000)&&typeof item.completed==="boolean"&&validTimestamp(item.updatedAt)) || !data.legacy.progress.every(item=>object(item.data))) throw new Error("A progress entry is invalid.");
  if (!data.records.every(record=>safeId(record.id)&&recordKinds.includes(record.kind)&&finite(record.updatedAt)&&record.updatedAt>=0&&object(record.data)&&record.deleted===false)) throw new Error("A study record is invalid.");
  const recordKeys=data.records.map(record=>`${record.kind}:${record.id}`);
  if (new Set(recordKeys).size !== recordKeys.length) throw new Error("The study records have duplicate IDs.");
  if (!data.images.every(image=>safeId(image.id)&&text(image.name,500)&&finite(image.createdAt)) || !data.papers.every(paper=>safeId(paper.id)&&text(paper.name,500)&&text(paper.subjectId,160)&&finite(paper.createdAt))) throw new Error("A local file entry is invalid.");
  uniqueKeys(data.images,"photos"); uniqueKeys(data.papers,"papers");
  if (data.preferences !== null && !validPreferences(data.preferences)) throw new Error("The subject setup is invalid.");
  return data;
}

// JSZip's checkCRC32 option expands every member before an application can apply
// limits. Stream each required member instead, limiting actual output (not only the
// directory's claimed sizes) and checking its CRC before touching storage.
type ZipEntry = JSZip.JSZipObject & {
  _data?:{uncompressedSize?:number;crc32?:number};
  internalStream:(type:"uint8array")=>{
    on:(event:"data"|"end"|"error",callback:(value:never)=>void)=>unknown;
    pause:()=>void;resume:()=>void;
  };
};
const crcTable = Array.from({length:256},(_,n)=>{let c=n;for(let i=0;i<8;i++) c=(c&1)?(0xedb88320^(c>>>1)):(c>>>1);return c>>>0;});
async function readMember(entry:JSZip.JSZipObject, limit:number):Promise<Uint8Array> {
  const member=entry as ZipEntry;
  const expected=member._data?.crc32;
  if (typeof expected!=="number") throw new Error("A backup file is unreadable.");
  return new Promise((resolve,reject)=>{
    const stream=member.internalStream("uint8array");
    const chunks:Uint8Array[]=[];let total=0,crc=0xffffffff,settled=false;
    stream.on("data",((chunk:Uint8Array)=>{
      if (settled) return;
      total+=chunk.byteLength;
      if (total>limit) {settled=true;stream.pause();reject(new Error("A file expands beyond the backup size limit."));return;}
      for (const byte of chunk) crc=crcTable[(crc^byte)&255]^(crc>>>8);
      chunks.push(chunk);
    }) as (value:never)=>void);
    stream.on("error",((error:unknown)=>{if(!settled){settled=true;reject(error);}}) as (value:never)=>void);
    stream.on("end",(()=>{
      if(settled)return;settled=true;
      if (((crc^0xffffffff)>>>0)!==(expected>>>0)){reject(new Error("A backup file failed its integrity check."));return;}
      const result=new Uint8Array(total);let offset=0;for(const chunk of chunks){result.set(chunk,offset);offset+=chunk.byteLength;}resolve(result);
    }) as (value:never)=>void);
    stream.resume();
  });
}
function uniqueById<T extends {id:string}>(current:T[],incoming:T[]):T[] {const seen=new Set(current.map(item=>item.id));return [...current,...incoming.filter(item=>{if(seen.has(item.id))return false;seen.add(item.id);return true;})];}

/** Validates and reads every member before touching storage; imports into guest only. */
export async function importWorkspace(file:File, owner:string):Promise<{records:number;files:number}> {
  if (owner!=="guest") throw new Error("Sign out and import into the on-device workspace first. You can then sign in to merge it.");
  if (file.size>MAX_ARCHIVE) throw new Error("The backup is larger than 150 MB.");
  const {default:JSZip}=await import("jszip");
  const zip=await JSZip.loadAsync(file);
  const files=Object.values(zip.files).filter(entry=>!entry.dir);
  if (files.length>1100) throw new Error("The backup contains too many files.");
  // Check declared uncompressed sizes before reading, to avoid expanding a zip bomb.
  let declared=0;
  for (const entry of files) {
    const size=(entry as unknown as {_data?:{uncompressedSize?:number}})._data?.uncompressedSize;
    if (typeof size !== "number" || !Number.isSafeInteger(size) || size<0 || size>MAX_FILE || (entry.unsafeOriginalName && entry.unsafeOriginalName !== entry.name)) throw new Error("A file in the backup is too large or unreadable.");
    declared+=size;
  }
  if (declared>MAX_ARCHIVE) throw new Error("The expanded backup is larger than 150 MB.");
  const dataFile=zip.file("data.json");if(!dataFile)throw new Error("data.json is missing.");
  let expanded=0;
  async function read(entry:JSZip.JSZipObject) {const bytes=await readMember(entry,Math.min(MAX_FILE,MAX_ARCHIVE-expanded));expanded+=bytes.byteLength;return bytes;}
  const data=validateBackup(JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(await read(dataFile))));
  const imageBlobs:WorkImage[]=[];
  for(const image of data.images){const entry=zip.file(`images/${image.id}.webp`);if(!entry)throw new Error("A photo is missing from the backup.");const bytes=await read(entry);imageBlobs.push({...image,owner:"guest",blob:new Blob([bytes as BlobPart],{type:"image/webp"})});}
  const paperBlobs:SavedPaper[]=[];
  for(const paper of data.papers){const entry=zip.file(`papers/${paper.id}.pdf`);if(!entry)throw new Error("A saved PDF is missing from the backup.");const bytes=await read(entry);const blob=new Blob([bytes as BlobPart],{type:"application/pdf"});paperBlobs.push({...paper,owner:"guest",blob,size:blob.size});}
  const current=readGuestData();
  const merged:GuestData={preferences:data.preferences ?? current.preferences,
    attempts:uniqueById(current.attempts,data.legacy.attempts),notes:uniqueById(current.notes,data.legacy.notes),plan:uniqueById(current.plan,data.legacy.plan),topicProgress:uniqueById(current.topicProgress,data.legacy.topicProgress),progress:uniqueById(current.progress ?? [],data.legacy.progress)};
  const currentTimer=getJson("y-paper:timer:guest") as {running?:boolean}|null;
  if(currentTimer?.running)throw new Error("Finish the current timer before importing a backup.");
  if(data.timer !== null && !validTimer(data.timer))throw new Error("The timer section is invalid.");
  if(data.settings !== null && !validSettings(data.settings))throw new Error("The settings section is invalid.");
  if(data.oldSessions !== null && (!validArray(data.oldSessions) || !data.oldSessions.every(item=>safeId(item.id))))throw new Error("The session history is invalid.");
  const keys=[GUEST_KEY,"y-paper:settings:v3","y-paper:timer:guest","y-paper:sessions:guest"];
  const previous=new Map(keys.map(key=>[key,localStorage.getItem(key)]));
  let imported=0,importedFiles=0;
  try {
    await studyDB.transaction("rw",studyDB.records,studyDB.imagesByOwner,studyDB.papersByOwner,async()=>{
      for(const item of data.records){const key=`guest:${item.kind}:${item.id}`;if(await studyDB.records.get(key))continue;await studyDB.records.add({...item,key,owner:"guest",deleted:false});imported++;}
      for(const item of imageBlobs){const existing=await studyDB.imagesByOwner.get(["guest",item.id]);if(existing)continue;await studyDB.imagesByOwner.add(item);importedFiles++;}
      for(const item of paperBlobs){const existing=await studyDB.papersByOwner.get(["guest",item.id]);if(existing)continue;await studyDB.papersByOwner.add(item);importedFiles++;}
      // If storage is disabled or full, throwing here aborts the IndexedDB transaction too.
      localStorage.setItem(GUEST_KEY,JSON.stringify(merged));
      if(data.settings) localStorage.setItem("y-paper:settings:v3",JSON.stringify(data.settings));
      if(data.timer) localStorage.setItem("y-paper:timer:guest",JSON.stringify(data.timer));
      if(validArray(data.oldSessions)){const existing=getJson("y-paper:sessions:guest");const prior=validArray(existing)?existing.filter(item=>safeId(item.id)) as Array<{id:string}>:[];const incoming=data.oldSessions.filter(item=>safeId(item.id)) as Array<{id:string}>;localStorage.setItem("y-paper:sessions:guest",JSON.stringify(uniqueById(prior,incoming)));}
    });
  } catch(error) {
    try {for(const [key,value] of previous)if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value);}catch{}
    throw error;
  }
  return {records:imported,files:importedFiles};
}
