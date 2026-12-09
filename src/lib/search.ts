import { papers } from "./papers";
import { subjectGroups, type Subject } from "./catalog";
import type { StudyRecord } from "./studyStore";
import type { StudyNote, StudyPlanItem } from "./userData";

export type SearchView = "papers" | "planner" | "notebook" | "tools" | "setup";
export type ToolSection = "reviews" | "mistakes" | "checklist";
export type SearchTarget = { view:SearchView; subjectId?:string; paperId?:string; itemId?:string; section?:ToolSection; query?:string };
export type SearchItem = { id:string; type:string; title:string; detail:string; keywords:string; exactCodes?:string[]; target:SearchTarget };

const value = (record:StudyRecord, key:string) => String(record.data[key] ?? "");
const normalize = (input:string) => input.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g," ").trim();

/** Scores exact codes, then titles/prefixes, token overlap, then small typos. */
export function searchScore(item:SearchItem, query:string):number {
  const q=normalize(query);if(!q)return 0;
  const title=normalize(item.title),detail=normalize(item.detail),all=normalize(`${item.title} ${item.detail} ${item.keywords}`);
  if (item.exactCodes?.some(code=>normalize(code)===q)) return 1200;
  if (title===q) return 1100;
  if (title.startsWith(q)) return 1000;
  if (detail.startsWith(q)) return 900;
  const terms=q.split(" "),words=all.split(" ");
  if (terms.every(term=>words.some(word=>word.startsWith(term)))) return 800;
  if (terms.every(term=>all.includes(term))) return 700;
  // At most one edit per word, so a misspelling does not match unrelated content.
  if (terms.every(term=>term.length>=4 && words.some(word=>oneEdit(term,word)))) return 400;
  return 0;
}
function oneEdit(a:string,b:string):boolean {
  if (Math.abs(a.length-b.length)>1)return false;
  let i=0,j=0,edits=0;
  while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++edits>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}
  return edits+(a.length-i)+(b.length-j)<=1;
}

/** The index contains metadata and personal text only; it never fetches papers. */
export function buildSearchIndex(subjects:Subject[],notes:StudyNote[],plan:StudyPlanItem[],records:StudyRecord[]):SearchItem[] {
  const result:SearchItem[]=[];
  for(const group of subjectGroups){
    const active=group.variants.find(variant=>subjects.some(subject=>subject.id===variant.id));
    const codes=group.variants.map(variant=>variant.code);
    const aliases=group.id==="0625"?"phys physics":group.id==="0510"?"esl english second language":group.id==="0500"?"first language english english first language":group.id==="0580"?"math maths mathematics":"";
    result.push({id:`subject:${group.id}`,type:"Subject",title:group.name,detail:codes.join(" · "),keywords:`${group.variants.map(v=>v.name).join(" ")} ${aliases}`,exactCodes:[...codes,...(group.id==="0625"?["phys","physics"]:group.id==="0510"?["esl","english second language"]:group.id==="0500"?["first language english","english first language"]:group.id==="0580"?["math","maths","mathematics"]:[])],target:active?{view:"papers",subjectId:active.id,itemId:`subject:${active.id}`}:{view:"setup",query:group.id}});
  }
  for(const paper of papers){
    const subject=subjects.find(item=>item.code===paper.subjectCode);if(!subject)continue;
    result.push({id:`paper:${paper.id}`,type:"Paper",title:`${paper.subjectCode}/${paper.component} · ${paper.session} ${paper.year}`,detail:`${subject.name} · ${paper.kind}`,keywords:`${subject.name} paper mark scheme ${paper.component}`,exactCodes:[`${paper.subjectCode}/${paper.component}`],target:{view:"papers",subjectId:subject.id,paperId:paper.id,itemId:`paper:${paper.id}`}});
  }
  for(const note of notes)result.push({id:`note:${note.id}`,type:"Note",title:note.text,detail:note.topic,keywords:note.subject,target:{view:"notebook",itemId:`note:${note.id}`}});
  for(const item of plan)result.push({id:`plan:${item.id}`,type:"Session",title:item.topic,detail:subjects.find(subject=>subject.id===item.subjectId)?.name ?? item.subjectId,keywords:item.dueDate,target:{view:"planner",itemId:`plan:${item.id}`}});
  for(const record of records){
    if(record.kind==="mistake")result.push({id:`mistake:${record.id}`,type:"Mistake",title:value(record,"mistake"),detail:value(record,"topic"),keywords:`${value(record,"subject")} ${value(record,"point")}`,target:{view:"tools",section:"mistakes",itemId:`mistake:${record.id}`}});
    if(record.kind==="objective")result.push({id:`objective:${record.id}`,type:"Objective",title:value(record,"text"),detail:subjects.find(subject=>subject.id===value(record,"subject"))?.name ?? value(record,"subject"),keywords:"checklist",target:{view:"tools",section:"checklist",itemId:`objective:${record.id}`}});
    if(record.kind==="card")result.push({id:`card:${record.id}`,type:"Card",title:value(record,"front"),detail:subjects.find(subject=>subject.id===value(record,"subject"))?.name ?? value(record,"subject"),keywords:value(record,"back"),target:{view:"tools",section:"reviews",itemId:`card:${record.id}`}});
    if(record.kind==="bookmark" && value(record,"kind")==="paper"){
      const paper=papers.find(item=>item.id===value(record,"ref"));const subject=subjects.find(item=>item.code===paper?.subjectCode);
      if(paper && subject)result.push({id:`bookmark:${record.id}`,type:"Bookmark",title:value(record,"title"),detail:subject.name,keywords:`${paper.subjectCode} ${paper.component}`,target:{view:"papers",subjectId:subject.id,paperId:paper.id,itemId:`paper:${paper.id}`}});
    }
  }
  return result;
}

export function findSearchResults(index:SearchItem[],query:string):SearchItem[] {
  return index.map(item=>({item,score:searchScore(item,query)})).filter(match=>match.score>0)
    .sort((a,b)=>b.score-a.score || a.item.title.localeCompare(b.item.title)).slice(0,20).map(match=>match.item);
}
