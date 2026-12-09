import type { StudyRecord } from "./studyStore";
import type { StudentPreferences } from "./userData";

export type PlannedObjective = { id:string; subjectId:string; text:string; confidence:0|1; minutes:number; examDate:string|null; updatedAt:number };
export type WeekAllocation = { weekStart:string; minutes:number; objectives:Array<{id:string;text:string;subjectId:string;minutes:number}> };
export type SuggestedPlan = { ordered:PlannedObjective[]; weeks:WeekAllocation[]; shortfallMinutes:number; afterHorizonMinutes:number; daysPerWeek:number; minutesPerDay:number };

function iso(date:Date) { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function addDays(date:Date,days:number) {const next=new Date(date.getFullYear(),date.getMonth(),date.getDate());next.setDate(next.getDate()+days);return next;}
function monday(date:Date) {return addDays(date,-((date.getDay()+6)%7));}
function validDate(value:unknown):value is string {
  if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
  const date=new Date(`${value}T12:00:00`);return Number.isFinite(date.getTime()) && iso(date)===value;
}

/**
 * A transparent, local suggestion based only on the student's own objectives,
 * confidence, exam dates and available days. Sixty percent of their selected
 * study time is allocated; the remaining forty percent is left as slack.
 * An objective may span several days. The first two weeks are shown; the full
 * dated horizon is used to calculate an honest shortfall (capped at two years).
 */
export function suggestPlan(preferences:StudentPreferences, records:StudyRecord[], now=new Date()):SuggestedPlan {
  const today=iso(now);
  const daySet=new Set((preferences.studyDays ?? [1,2,3,4,5]).filter(day=>Number.isInteger(day)&&day>=0&&day<=6));
  const minutesPerDay=Math.max(0,Math.min(1440,Number(preferences.minutesPerDay ?? 25)||0));
  const ordered:PlannedObjective[]=records.flatMap(record=>{
    if(record.kind!=="objective" || record.deleted || !preferences.subjects.includes(String(record.data.subject)))return [];
    const confidence=Number(record.data.confidence);if(confidence!==0 && confidence!==1)return [];
    const text=String(record.data.text ?? "").trim();if(!text)return [];
    const subjectId=String(record.data.subject), date=preferences.examDates?.[subjectId];
    const examDate=validDate(date)&&date>=today ? date : null;
    const estimate=Number(record.data.estimateMinutes);
    const minutes=Number.isFinite(estimate)&&estimate>=5&&estimate<=360 ? estimate : 25;
    return [{id:record.id,subjectId,text,confidence:confidence as 0|1,minutes,examDate,updatedAt:record.updatedAt}];
  }).sort((a,b)=>(a.examDate ?? "9999").localeCompare(b.examDate ?? "9999") || a.confidence-b.confidence || a.updatedAt-b.updatedAt || a.id.localeCompare(b.id));
  const start=monday(now), firstTwoEnd=addDays(start,14), capEnd=addDays(now,730);
  const latest=ordered.reduce((last,item)=>item.examDate && item.examDate>last ? item.examDate : last,iso(firstTwoEnd));
  const horizon=latest<iso(capEnd)?latest:iso(capEnd);
  const days:Array<{date:string;week:string;available:number}>=[];
  for(let date=new Date(now.getFullYear(),now.getMonth(),now.getDate());iso(date)<horizon;date=addDays(date,1)){
    if(daySet.has(date.getDay()))days.push({date:iso(date),week:iso(monday(date)),available:minutesPerDay*0.6});
  }
  const allocations=new Map<string,Map<string,{id:string;text:string;subjectId:string;minutes:number}>>();
  let shortfall=0,afterHorizon=0;
  for(const objective of ordered){
    let remaining=objective.minutes;
    for(const day of days){
      if(remaining<=0)break;
      if(objective.examDate && day.date>=objective.examDate)break;
      const take=Math.min(remaining,day.available);if(take<=0)continue;
      remaining-=take;day.available-=take;
      const week=allocations.get(day.week) ?? new Map();
      const entry=week.get(objective.id) ?? {id:objective.id,text:objective.text,subjectId:objective.subjectId,minutes:0};
      entry.minutes+=take;week.set(objective.id,entry);allocations.set(day.week,week);
    }
    if(remaining>0){if(objective.examDate && objective.examDate<=horizon)shortfall+=remaining;else afterHorizon+=remaining;}
  }
  const weeks=[0,7].map(offset=>{
    const weekStart=iso(addDays(start,offset));
    const objectives=[...(allocations.get(weekStart)?.values() ?? [])].map(item=>({...item,minutes:Math.round(item.minutes*10)/10}));
    return {weekStart,objectives,minutes:Math.round(objectives.reduce((sum,item)=>sum+item.minutes,0)*10)/10};
  });
  return {ordered,weeks,shortfallMinutes:Math.round(shortfall*10)/10,afterHorizonMinutes:Math.round(afterHorizon*10)/10,daysPerWeek:daySet.size,minutesPerDay};
}
