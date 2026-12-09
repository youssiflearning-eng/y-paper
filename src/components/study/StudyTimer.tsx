"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ExternalLink, Pause, Play, RotateCcw } from "lucide-react";
import type { Subject } from "@/lib/catalog";
import { papers, type IndexedPaper } from "@/lib/papers";
import { studyDB, type useStudyRecords } from "@/lib/studyStore";
import { Sheet } from "@/components/ui/Sheet";

export type TimerRequest = { subjectId:string; topic:string; minutes:number; paper?:IndexedPaper; objectiveId?:string };
type QuestionMark = { id:string; number:string; scored:string; available:string };
type TimerState = {
  id:string; subjectId:string; topic:string; minutes:number; remaining:number; endAt:number|null;
  startedAt:number|null; endedAt:number|null; running:boolean; examMode:boolean; complete:boolean; warned:boolean;
  paperId:string|null; objectiveId:string|null; score:string; total:string; questions:QuestionMark[];
};
type Store = ReturnType<typeof useStudyRecords>;
function initial(request:TimerRequest, examMode = !!request.paper):TimerState {
  return {id:crypto.randomUUID(),subjectId:request.subjectId,topic:request.topic,minutes:request.minutes,remaining:request.minutes*60,endAt:null,startedAt:null,endedAt:null,running:false,examMode,complete:false,warned:false,paperId:request.paper?.id ?? null,objectiveId:request.objectiveId ?? null,score:"",total:request.paper?.maxMarks?.toString() ?? "",questions:[]};
}
function format(seconds:number){return `${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;}

export function StudyTimer({ subjects, request, scope, store, onBack }: {subjects:Subject[];request:TimerRequest;scope:string;store:Store;onBack:()=>void}) {
  const key = `y-paper:timer:${scope}`;
  const [state,setState] = useState<TimerState>(() => initial(request));
  const [loaded,setLoaded] = useState(false);
  const [message,setMessage] = useState("");
  const [confirmLeave,setConfirmLeave] = useState(false);
  const [confirmEnd,setConfirmEnd] = useState(false);
  const [saving,setSaving] = useState(false);
  const [marksSaved,setMarksSaved] = useState(false);
  const logged = useRef<string|null>(null);
  const logging = useRef<Promise<void>|null>(null);
  const putManyRef = useRef(store.putMany);
  putManyRef.current = store.putMany;
  const paper = state.paperId ? papers.find(item => item.id === state.paperId) : undefined;
  const requestDiffers = request.paper ? request.paper.id !== state.paperId : !!request.objectiveId && request.objectiveId !== state.objectiveId;
  const objective = state.objectiveId ? store.records.find(item=>item.kind==="objective" && item.id===state.objectiveId) : undefined;

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const stored = JSON.parse(raw) as Partial<TimerState> & {paper?:IndexedPaper};
        if ((stored.running || stored.complete || stored.startedAt) && stored.subjectId && typeof stored.minutes === "number") {
          const fallback = initial({subjectId:stored.subjectId,topic:stored.topic ?? "",minutes:stored.minutes});
          setState({...fallback,...stored,id:stored.id ?? fallback.id,paperId:stored.paperId ?? stored.paper?.id ?? null,questions:Array.isArray(stored.questions) ? stored.questions : []});
        }
      }
    } catch { setMessage("The previous timer could not be opened on this device."); }
    setLoaded(true);
  // Rehydrate only on mount/account change; the request describes a new screen entry.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(key,JSON.stringify(state)); }
    catch { setMessage("The timer cannot be saved on this device. Keep this page open."); }
  }, [key,state,loaded]);
  useEffect(() => {
    if (!state.running || !state.endAt) return;
    let frame = 0;
    const tick = () => {
      const now = Date.now();
      const remaining = Math.max(0,Math.ceil((state.endAt! - now)/1000));
      setState(current => {
        if (current.remaining === remaining && remaining > 0) return current;
        return {...current,remaining,warned:current.warned || (current.examMode && remaining <= 300),running:remaining > 0,complete:remaining === 0,endedAt:remaining === 0 ? current.endAt : current.endedAt};
      });
      if (remaining > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [state.running,state.endAt,state.examMode]);
  useEffect(() => {
    if (!state.running) return;
    const prevent = (event:BeforeUnloadEvent) => {event.preventDefault();};
    window.addEventListener("beforeunload",prevent);
    return () => window.removeEventListener("beforeunload",prevent);
  }, [state.running]);

  async function logCompletedSession() {
    if (!state.complete || !state.startedAt) return;
    if (logged.current === state.id) {if(logging.current)await logging.current;return;}
    logged.current = state.id;
    const work = (async () => {
    try {
      const sessionKey = `${scope}:session:${state.id}`;
      const paperKey = `${scope}:paperAttempt:${state.id}`;
      const [existingSession,existingPaper] = await Promise.all([studyDB.records.get(sessionKey),studyDB.records.get(paperKey)]);
      const actualSeconds = Math.max(0,state.minutes*60-state.remaining);
      const writes:Parameters<Store["putMany"]>[0] = [];
      if (!existingSession) writes.push({kind:"session",id:state.id,data:{subject:state.subjectId,topic:state.topic,plannedMinutes:state.minutes,actualSeconds,startedAt:state.startedAt,endedAt:state.endedAt ?? Date.now(),completed:state.remaining===0,paperId:state.paperId,objectiveId:state.objectiveId}});
      if (state.paperId && !existingPaper) writes.push({kind:"paperAttempt",id:state.id,data:{paperId:state.paperId,subject:state.subjectId,subjectCode:paper?.subjectCode ?? "",marks:null,total:null,questionMarks:[],durationSeconds:actualSeconds,completedAt:new Date(state.endedAt ?? Date.now()).toISOString()}});
      if (writes.length) await putManyRef.current(writes);
      setMessage(state.paperId ? "Paper session saved. Add your own marks when you are ready." : "Session saved on this device.");
    } catch (error) { logged.current = null; setMessage("The session could not be saved. Keep this page open and retry."); throw error; }
    })();
    logging.current = work;
    try { await work; }
    finally { if(logging.current === work) logging.current = null; }
  }
  useEffect(() => { if (loaded && state.complete) void logCompletedSession().catch(() => {});
  // Session ID and completion are the only automatic log triggers.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded,state.complete,state.id]);

  function change(next:Partial<TimerState>) { setState(current => ({...current,...next})); }
  function start() {const now=Date.now();change({running:true,endAt:now+state.remaining*1000,startedAt:state.startedAt ?? now,endedAt:null,complete:false});}
  function pause() {if(state.examMode)return;change({running:false,remaining:Math.max(0,Math.ceil(((state.endAt ?? Date.now())-Date.now())/1000)),endAt:null});}
  function finishEarly() {const remaining=state.running ? Math.max(0,Math.ceil(((state.endAt ?? Date.now())-Date.now())/1000)) : state.remaining;change({remaining,running:false,complete:true,endedAt:Date.now()});setConfirmEnd(false);}
  function reset() {logged.current=null;setMarksSaved(false);setMessage("");setState(initial({subjectId:state.subjectId,topic:state.topic,minutes:state.minutes,paper,objectiveId:state.objectiveId ?? undefined},state.examMode));}
  async function saveMarks() {
    if (!paper || saving) return;
    const score = state.score === "" ? null : Number(state.score);
    const total = state.total === "" ? null : Number(state.total);
    const questionMarks = state.questions.map(q => ({number:q.number.trim(),scored:Number(q.scored),available:Number(q.available)}));
    if ((score !== null && (!Number.isInteger(score) || total === null || !Number.isInteger(total) || total < 1 || score < 0 || score > total)) || questionMarks.some(q => !q.number || !Number.isInteger(q.scored) || !Number.isInteger(q.available) || q.scored < 0 || q.available < 1 || q.scored > q.available)) {setMessage("Enter valid marks and maximums, or leave them blank.");return;}
    setSaving(true);
    try {
      await logCompletedSession();
      await store.put("paperAttempt",{paperId:paper.id,subject:state.subjectId,subjectCode:paper.subjectCode,marks:score,total:score === null ? null : total,questionMarks,durationSeconds:Math.max(0,state.minutes*60-state.remaining),completedAt:new Date(state.endedAt ?? Date.now()).toISOString()},state.id);
      setMarksSaved(true);setMessage("Your marks were saved. They are self-entered, not automatically assessed.");
    } catch {setMessage("Your marks could not be saved. The entries are still here.");}
    finally {setSaving(false);}
  }
  function updateQuestion(id:string, patch:Partial<QuestionMark>) {change({questions:state.questions.map(q => q.id === id ? {...q,...patch} : q)});setMarksSaved(false);}
  const percent = state.minutes ? Math.max(0,Math.min(1,state.remaining/(state.minutes*60))) : 0;
  const circumference = 2*Math.PI*85;
  if (!loaded) return <section className="v3-panel v3-tool-panel" role="status">Opening your timer…</section>;
  return <section className="v3-timer-page">
    <button type="button" className="v3-text-button" onClick={() => state.running ? setConfirmLeave(true) : onBack()}><ArrowLeft size={16}/> Back to your study space</button>
    <div className="v3-timer-heading"><div><p className="v3-kicker">TIME TO FOCUS</p><h1>{state.examMode ? "Timed paper" : "Study session"}</h1><p>A quiet space for the work in front of you.</p></div></div>
    {requestDiffers ? <p className="v3-tool-message" role="status">A previous session is {state.complete ? "ready to review" : "still in progress"}. Finish it before starting the selected paper.</p> : null}
    {message ? <p className="v3-tool-message" role="status">{message} {state.complete && logged.current === null ? <button type="button" className="v3-text-button" onClick={() => void logCompletedSession().catch(() => {})}>Retry</button> : null}</p> : null}
    <div className="v3-timer-layout"><div className="v3-timer-card"><div className="v3-timer-ring"><svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="85" fill="none" stroke="var(--line)" strokeWidth="3"/><circle cx="100" cy="100" r="85" fill="none" stroke="var(--brand)" strokeWidth="3" strokeDasharray={circumference} strokeDashoffset={circumference*(1-percent)} strokeLinecap="round" transform="rotate(-90 100 100)"/></svg><div><span className="v3-timer-value" role="timer" aria-live="off">{format(state.remaining)}</span><small>{state.complete ? "Session complete" : state.running ? "Time remaining" : "Ready when you are"}</small></div></div>
      {state.warned && state.remaining > 0 ? <p className="v3-timer-warning" role="status">Five minutes or less remaining.</p> : null}
      <div className="v3-timer-actions">{!state.complete ? <button type="button" className="v3-button v3-button--primary" onClick={state.running ? pause : start} disabled={state.running && state.examMode}>{state.running ? <><Pause size={16}/> {state.examMode ? "Exam in progress" : "Pause"}</> : <><Play size={16}/> {state.startedAt ? "Resume" : "Start session"}</>}</button> : <span className="v3-session-finished"><Check size={16}/> Finished</span>}{state.startedAt && !state.complete ? <button type="button" className="v3-button v3-button--secondary" onClick={() => setConfirmEnd(true)}>Finish early</button> : null}<button type="button" className="v3-button v3-button--secondary" onClick={reset} disabled={state.running || (!!state.startedAt && !state.complete)}><RotateCcw size={16}/> Reset</button></div>
      {state.examMode ? <p className="v3-muted v3-timer-mode-note">Pause is unavailable in exam conditions. At zero the session is logged; work on the external paper is not submitted by y-Paper.</p> : <p className="v3-muted v3-timer-mode-note">The timer keeps its place if you leave this page.</p>}
      {requestDiffers && state.complete ? <button type="button" className="v3-button v3-button--secondary" onClick={() => {logged.current=null;setState(initial(request));setMarksSaved(false);setMessage("");}}>{request.paper ? "Start selected paper" : "Start selected session"}</button> : null}
    </div><div className="v3-timer-settings v3-panel"><h2>Session details</h2><label className="v3-label">Subject<select className="v3-input" value={state.subjectId} disabled={!!state.startedAt || !!paper} onChange={event => change({subjectId:event.target.value})}>{subjects.map(subject => <option key={subject.id} value={subject.id}>{subject.name} · {subject.code}</option>)}</select></label><label className="v3-label">What are you working on?<input className="v3-input" value={state.topic} disabled={!!state.startedAt || !!paper} onChange={event => change({topic:event.target.value})} placeholder="A topic or paper"/></label><label className="v3-label">Duration<select className="v3-input" value={state.minutes} disabled={!!state.startedAt || !!paper} onChange={event => {const minutes=Number(event.target.value);change({minutes,remaining:minutes*60});}}>{Array.from(new Set([15,25,45,60,75,90,105,120,150,state.minutes])).sort((a,b)=>a-b).map(minutes => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label><label className="v3-check-label"><input type="checkbox" checked={state.examMode} disabled={!!state.startedAt || !!paper} onChange={event => change({examMode:event.target.checked})}/> Exam conditions (no pause)</label>
      {paper ? <div className="v3-timer-paper-links"><a className="v3-text-button" href={paper.questionUrl} target="_blank" rel="noopener noreferrer">Open question paper <ExternalLink size={15}/></a><small>{paper.sourceHost} · opens on another site</small>{state.complete ? <a className="v3-text-button" href={paper.markSchemeUrl} target="_blank" rel="noopener noreferrer">Open mark scheme <ExternalLink size={15}/></a> : null}</div> : null}
      {state.complete && objective ? <div className="v3-mark-entry"><h3>How does this objective feel now?</h3><p className="v3-muted">Your choice updates your own checklist.</p><div className="v3-rating-buttons">{["Shaky","Okay","Solid"].map((label,index)=><button type="button" className={`v3-choice ${Number(objective.data.confidence)===index?"is-selected":""}`} aria-pressed={Number(objective.data.confidence)===index} key={label} onClick={()=>void store.put("objective",{...objective.data,confidence:index,lastReviewed:new Date().toISOString()},objective.id).then(()=>setMessage("Checklist updated.")).catch(()=>setMessage("Your confidence could not be saved."))}>{label}</button>)}</div></div> : null}
      {state.complete && paper ? <div className="v3-mark-entry"><h3>Record your mark</h3><p className="v3-muted">Optional. Marks are entered by you, not automatically assessed.</p><div><label className="v3-label">Marks scored<input type="number" min="0" step="1" className="v3-input" value={state.score} onChange={event => {change({score:event.target.value});setMarksSaved(false);}}/></label><label className="v3-label">Marks available<input type="number" min="1" step="1" className="v3-input" value={state.total} onChange={event => {change({total:event.target.value});setMarksSaved(false);}}/></label></div><h4>Per-question marks <span className="v3-muted">(optional)</span></h4>{state.questions.map(q => <div className="v3-question-mark" key={q.id}><label className="v3-label">Question<input className="v3-input" value={q.number} onChange={event => updateQuestion(q.id,{number:event.target.value})}/></label><label className="v3-label">Mark<input type="number" min="0" className="v3-input" value={q.scored} onChange={event => updateQuestion(q.id,{scored:event.target.value})}/></label><label className="v3-label">Out of<input type="number" min="1" className="v3-input" value={q.available} onChange={event => updateQuestion(q.id,{available:event.target.value})}/></label></div>)}<button type="button" className="v3-text-button" onClick={() => change({questions:[...state.questions,{id:crypto.randomUUID(),number:"",scored:"",available:""}]})}>Add question mark</button><button type="button" className="v3-button v3-button--primary" onClick={() => void saveMarks()} disabled={saving}>{saving ? "Saving…" : marksSaved ? "Marks saved" : "Save marks"}</button></div> : null}
    </div></div>
    {confirmLeave ? <Sheet title="Leave the timer running?" onClose={() => setConfirmLeave(false)}><p className="v3-muted">The end time stays saved on this device. The timer will continue while you are away.</p><div className="v3-drop-actions"><button type="button" className="v3-button v3-button--secondary" onClick={() => setConfirmLeave(false)}>Stay here</button><button type="button" className="v3-button v3-button--primary" onClick={() => {setConfirmLeave(false);onBack();}}>Leave timer running</button></div></Sheet> : null}
    {confirmEnd ? <Sheet title="Finish this session early?" onClose={() => setConfirmEnd(false)}><p className="v3-muted">The elapsed time will be saved. Your work on the external paper is not submitted by y-Paper.</p><div className="v3-drop-actions"><button type="button" className="v3-button v3-button--secondary" onClick={() => setConfirmEnd(false)}>Keep working</button><button type="button" className="v3-button v3-button--primary" onClick={finishEarly}>Finish session</button></div></Sheet> : null}
  </section>;
}
