"use client";

import { suggestPlan } from "@/lib/planner";
import type { Subject } from "@/lib/catalog";
import type { StudyRecord } from "@/lib/studyStore";
import type { StudentPreferences } from "@/lib/userData";

export function SuggestedPlan({preferences,subjects,records,onChecklist,onAdjust,onStart}:{preferences:StudentPreferences;subjects:Subject[];records:StudyRecord[];onChecklist:()=>void;onAdjust:()=>void;onStart:(subjectId:string,topic:string,minutes:number,objectiveId?:string)=>void}) {
  const plan=suggestPlan(preferences,records);
  return <section className="v3-panel v3-suggested-plan" aria-labelledby="suggested-plan-title">
    <div className="v3-panel-head"><div><p className="v3-kicker">FROM YOUR CHECKLIST</p><h2 id="suggested-plan-title">A suggested two weeks</h2></div></div>
    <p className="v3-muted">We order your unfinished objectives by exam date, then confidence and last update. We allocate 60% of {plan.minutesPerDay} minutes on each of your {plan.daysPerWeek} chosen study {plan.daysPerWeek===1?"day":"days"}; 40% stays free. An objective takes the minutes you enter, or 25 minutes if you haven’t set an estimate.</p>
    {!plan.ordered.length ? <div className="v3-plan-empty"><p>Add an objective to your own checklist, then mark how confident you feel. The suggestion will appear here.</p><button type="button" className="v3-text-button" onClick={onChecklist}>Open checklist →</button></div> : <>
      {plan.shortfallMinutes>0 ? <div className="v3-plan-shortfall" role="status">Your estimates need about {(plan.shortfallMinutes/60).toFixed(1)} more hours before the dates you entered. <button type="button" onClick={onAdjust}>Adjust your study time</button></div> : null}
      <div className="v3-suggested-weeks">{plan.weeks.map((week,index)=><section key={week.weekStart}><h3>{index===0?"This week":"Next week"} <small>from {week.weekStart} · {week.minutes} min allocated</small></h3>{week.objectives.length?<ul>{week.objectives.map(item=>{const objective=plan.ordered.find(entry=>entry.id===item.id)!;const subject=subjects.find(entry=>entry.id===item.subjectId);return <li key={item.id}><div><strong>{item.text}</strong><small>{subject?.name ?? "Subject"} · {item.minutes} min this week{objective.examDate?` · exam ${objective.examDate}`:" · no exam date entered"}</small></div><button type="button" className="v3-text-button" onClick={()=>onStart(objective.subjectId,objective.text,objective.minutes,objective.id)}>Start</button></li>})}</ul>:<p className="v3-muted">No objectives allocated this week.</p>}</section>)}</div>
      {plan.afterHorizonMinutes>0?<p className="v3-muted">{plan.afterHorizonMinutes} estimated minutes are not allocated within this planning window. Add dates or adjust your available time.</p>:null}
    </>}
    <p className="v3-muted">This suggestion recalculates when your checklist, dates or available time change. It does not alter your saved sessions.</p>
  </section>;
}
