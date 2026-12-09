"use client";
import { useEffect, useRef, useState } from "react";
import { liveQuery } from "dexie";
import { Download, FilePlus2 } from "lucide-react";
import { studyDB, type SavedPaper } from "@/lib/studyStore";
import type { Subject } from "@/lib/catalog";
import { Sheet } from "@/components/ui/Sheet";

export function LocalPapers({subjects,owner}:{subjects:Subject[];owner:string}){
 const [papers,setPapers]=useState<SavedPaper[]>([]);const [subject,setSubject]=useState(subjects[0]?.id??"");const [open,setOpen]=useState<SavedPaper|null>(null);const [message,setMessage]=useState("");const [pending,setPending]=useState<SavedPaper|null>(null);const timer=useRef<number|null>(null);
 useEffect(()=>{const sub=liveQuery(()=>studyDB.papersByOwner.where("owner").equals(owner).toArray()).subscribe({next:setPapers,error:()=>setMessage("This device could not open its offline storage.")});return()=>sub.unsubscribe()},[owner]);
 useEffect(()=>{if(papers.length && navigator.onLine)void preparePdfReader();},[papers.length]);
 async function add(file:File){if(file.type!=="application/pdf"&&!file.name.toLowerCase().endsWith(".pdf")){setMessage("Choose a PDF file.");return;}if(file.size>30*1024*1024){setMessage("Choose a PDF smaller than 30 MB.");return;}try{await studyDB.papersByOwner.put({id:crypto.randomUUID(),owner,subjectId:subject,name:file.name,blob:file,size:file.size,createdAt:Date.now()});const readerReady=await preparePdfReader();setMessage(readerReady?"Saved on this device for offline use.":"PDF saved on this device. Connect once to prepare the offline reader.");}catch{setMessage("The file could not be saved. Check your device storage.");}}
 function remove(item:SavedPaper){if(pending){if(timer.current)window.clearTimeout(timer.current);void studyDB.papersByOwner.delete([pending.owner,pending.id]);}setPending(item);timer.current=window.setTimeout(()=>{void studyDB.papersByOwner.delete([item.owner,item.id]);setPending(null)},8000);}
 return <section className="v3-panel v3-local-papers"><div className="v3-tool-panel-head"><div><p className="v3-kicker">ON THIS DEVICE</p><h2>Saved for offline</h2></div><Download size={20}/></div><p className="v3-muted">Add a PDF you have downloaded for personal use. The file stays on this device and is never uploaded by y-Paper.</p><div className="v3-local-paper-actions"><label className="v3-label">Subject<select className="v3-input" value={subject} onChange={e=>setSubject(e.target.value)}>{subjects.map(s=><option key={s.id} value={s.id}>{s.name} · {s.code}</option>)}</select></label><label className="v3-button v3-button--secondary"><FilePlus2 size={16}/> Save a PDF<input className="sr-only" type="file" accept="application/pdf,.pdf" onChange={e=>{const file=e.target.files?.[0];if(file)void add(file);e.target.value=""}}/></label></div>{message?<p role="status" className="v3-tool-message">{message}</p>:null}{pending?<p role="status" className="v3-undo">Removed. <button type="button" onClick={()=>{if(timer.current)window.clearTimeout(timer.current);setPending(null)}}>Undo</button></p>:null}{papers.filter(p=>p.id!==pending?.id).length?<ul className="v3-record-list">{papers.filter(p=>p.id!==pending?.id).map(item=><li key={item.id}><div><strong>{item.name}</strong><small>{subjects.find(s=>s.id===item.subjectId)?.name??"Subject"} · {(item.size/1024/1024).toFixed(1)} MB · local file</small><button className="v3-text-button" type="button" onClick={()=>setOpen(item)}>Read offline</button></div><button type="button" onClick={()=>remove(item)}>Remove</button></li>)}</ul>:<p className="v3-muted">No local PDFs saved yet.</p>}{open?<Sheet title={open.name} onClose={()=>setOpen(null)}><PdfReader file={open}/></Sheet>:null}</section>;
}
function PdfReader({file}:{file:SavedPaper}){const canvas=useRef<HTMLCanvasElement>(null);const [page,setPage]=useState(1);const [pages,setPages]=useState(0);const [error,setError]=useState("");const [url,setUrl]=useState("");
 useEffect(()=>{const next=URL.createObjectURL(file.blob);setUrl(next);return()=>URL.revokeObjectURL(next)},[file]);
 useEffect(()=>{let cancelled=false;let renderTask:{cancel:()=>void;promise:Promise<void>}|undefined;let destroy:(()=>void)|undefined;void(async()=>{try{const pdfjs=await import("pdfjs-dist");pdfjs.GlobalWorkerOptions.workerSrc="/vendor/pdf.worker.min.mjs";const data=new Uint8Array(await file.blob.arrayBuffer());const loadingTask=pdfjs.getDocument({data});destroy=()=>{void loadingTask.destroy()};const doc=await loadingTask.promise;if(cancelled){destroy();return;}setPages(doc.numPages);const pdfPage=await doc.getPage(Math.min(page,doc.numPages));const node=canvas.current;if(!node||cancelled)return;const container=node.parentElement;const natural=pdfPage.getViewport({scale:1});const scale=Math.min(2,Math.max(.5,(container?.clientWidth??500)/natural.width));const viewport=pdfPage.getViewport({scale});node.width=Math.ceil(viewport.width);node.height=Math.ceil(viewport.height);const context=node.getContext("2d");if(!context)throw new Error("Canvas unavailable");renderTask=pdfPage.render({canvas:node,canvasContext:context,viewport});await renderTask.promise;}catch(e){if(!cancelled && !(e instanceof Error&&e.name==="RenderingCancelledException"))setError("This PDF could not be displayed here. Open the local file instead.");}})();return()=>{cancelled=true;renderTask?.cancel();destroy?.()}},[file,page]);
 return <div className="v3-pdf-reader">{error?<p role="alert" className="v3-inline-error">{error}</p>:null}<div className="v3-pdf-controls"><button className="v3-button v3-button--secondary" type="button" disabled={page<=1} onClick={()=>setPage(p=>p-1)}>Previous</button><span>Page {page}{pages?` of ${pages}`:""}</span><button className="v3-button v3-button--secondary" type="button" disabled={!pages||page>=pages} onClick={()=>setPage(p=>p+1)}>Next</button>{url?<a href={url} download={file.name} className="v3-icon-button" aria-label="Download local file"><Download size={18}/></a>:null}</div><div className="v3-pdf-canvas"><canvas ref={canvas} aria-label={`Page ${page} of ${file.name}`}/></div><p className="v3-muted">This is your local file. Its contents are not uploaded.</p></div>;
}

// Warm the PDF.js code and worker while online, even if the student has not opened
// the file yet. PDFs themselves remain only in IndexedDB, never in the shell cache.
let preparation:Promise<boolean>|null=null;
function preparePdfReader():Promise<boolean>{
 if(preparation)return preparation;
 if(typeof navigator==="undefined"||!navigator.onLine||typeof caches==="undefined")return Promise.resolve(false);
 preparation=(async()=>{try{
   await import("pdfjs-dist");
   const cache=await caches.open("y-paper-reader-v1");
   const resources=performance.getEntriesByType("resource").map(entry=>entry.name).filter(name=>{try{const u=new URL(name);return u.origin===location.origin&&u.pathname.startsWith("/_next/static/");}catch{return false;}});
   await Promise.all([cache.add("/vendor/pdf.worker.min.mjs"),...resources.map(url=>cache.add(url))]);
   return true;
 }catch{return false;}})().then(ok=>{if(!ok)preparation=null;return ok});
 return preparation;
}
