"use client";

import { useState } from "react";
import { papersForCode } from "@/lib/papers";
import type { Subject } from "@/lib/catalog";
import type { StudyRecord } from "@/lib/studyStore";
import type { Attempt } from "@/lib/userData";

const DAY = 24*60*60*1000;
function validScore(score:unknown,total:unknown):score is number {return typeof score === "number" && typeof total === "number" && Number.isFinite(score) && total > 0 && score >= 0 && score <= total;}
export function marksForSubject(subject:Subject, attempts:Attempt[], records:StudyRecord[], since:number) {
  const legacy = attempts.filter(item => (item.subject === subject.name || item.subject === subject.id || item.subject === subject.code) && (item.createdAt?.toMillis() ?? 0) >= since && validScore(item.score,item.total)).map(item => ({score:item.score,total:item.total}));
  const papers = records.filter(item => item.kind === "paperAttempt" && (item.data.subject === subject.id || item.data.subjectCode === subject.code) && new Date(String(item.data.completedAt ?? "")).getTime() >= since && validScore(item.data.marks,item.data.total)).map(item => ({score:Number(item.data.marks),total:Number(item.data.total)}));
  return [...legacy,...papers];
}
export function Progress({subjects,attempts,records}:{subjects:Subject[];attempts:Attempt[];records:StudyRecord[]}) {
  const [filter,setFilter]=useState("all");
  const now=Date.now();const since=now-30*DAY;
  const selected=filter==="all"?subjects:subjects.filter(subject=>subject.id===filter);
  const sessions=records.filter(item=>item.kind==="session"&&Number(item.data.endedAt)>=now-7*DAY).sort((a,b)=>Number(b.data.endedAt)-Number(a.data.endedAt));
  const seconds=sessions.reduce((sum,item)=>sum+Math.max(0,Number(item.data.actualSeconds)||0),0);
  return <section className="v3-progress-page"><div className="v3-page-heading"><p className="v3-kicker">YOUR OWN WORK</p><h1>Progress, without guesswork.</h1><p>Marks are entered by you. Percentages are calculated from marks available and scored in the last 30 days.</p></div><label className="v3-label v3-progress-filter">Subject<select className="v3-input" value={filter} onChange={event=>setFilter(event.target.value)}><option value="all">All your subjects</option>{subjects.map(subject=><option value={subject.id} key={subject.id}>{subject.name} · {subject.code}</option>)}</select></label><div className="v3-progress-grid">{selected.map(subject=>{const marks=marksForSubject(subject,attempts,records,since);const earned=marks.reduce((sum,item)=>sum+item.score,0);const total=marks.reduce((sum,item)=>sum+item.total,0);const done=new Set(records.filter(item=>item.kind==="paperAttempt"&&item.data.subjectCode===subject.code).map(item=>String(item.data.paperId)));const indexed=papersForCode(subject.code).length;return <article className="v3-panel v3-progress-card" key={subject.id}><p className="v3-kicker"><bdi>{subject.code}</bdi></p><h2>{subject.name}</h2>{total?<><strong className="v3-progress-value">{Math.round(100*earned/total)}%</strong><p>{earned} of {total} marks · {marks.length} {marks.length===1?"entry":"entries"} · last 30 days</p></>:<p className="v3-progress-no-marks">No marks logged in the last 30 days.</p>}<p>{done.size} of {indexed} indexed papers logged · all time</p><p className="v3-muted">A grade estimate is not shown: verified threshold data is not available here yet.</p></article>})}</div><section className="v3-panel v3-session-log"><div className="v3-tool-panel-head"><div><p className="v3-kicker">LAST 7 DAYS</p><h2>Study sessions</h2></div><span>{Math.round(seconds/60)} min · {sessions.length} {sessions.length===1?"session":"sessions"}</span></div>{sessions.length?<div className="v3-table-scroll"><table><thead><tr><th>Date</th><th>Subject</th><th>Work</th><th>Time</th></tr></thead><tbody>{sessions.map(item=><tr key={item.id}><td>{new Date(Number(item.data.endedAt)).toLocaleDateString()}</td><td>{subjects.find(subject=>subject.id===item.data.subject)?.name ?? String(item.data.subject ?? "")}</td><td>{String(item.data.topic ?? "") || "Study session"}</td><td>{Math.round(Number(item.data.actualSeconds)/60)} min</td></tr>)}</tbody></table></div>:<p className="v3-muted">Your completed study sessions will appear here.</p>}</section></section>;
}
