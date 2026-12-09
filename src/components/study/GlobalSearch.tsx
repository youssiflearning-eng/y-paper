"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { buildSearchIndex, findSearchResults, type SearchTarget } from "@/lib/search";
import type { Subject } from "@/lib/catalog";
import type { StudyRecord } from "@/lib/studyStore";
import type { StudyNote, StudyPlanItem } from "@/lib/userData";

export function GlobalSearch({subjects,notes,plan,records,owner,onClose,onNavigate}:{subjects:Subject[];notes:StudyNote[];plan:StudyPlanItem[];records:StudyRecord[];owner:string;onClose:()=>void;onNavigate:(target:SearchTarget)=>void}) {
  const [query,setQuery]=useState("");
  const [index,setIndex]=useState(0);
  const [recent,setRecent]=useState<string[]>([]);
  const storageKey=`y-paper:recent-searches:${owner}`;
  useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(storageKey) ?? "[]");if(Array.isArray(saved))setRecent(saved.filter((item):item is string=>typeof item==="string").slice(0,5));}catch{}},[storageKey]);
  const searchIndex=useMemo(()=>buildSearchIndex(subjects,notes,plan,records),[subjects,notes,plan,records]);
  const results=useMemo(()=>findSearchResults(searchIndex,query),[searchIndex,query]);
  const groups=useMemo(()=>{
    const collected=new Map<string,typeof results>();
    for(const item of results){const group=collected.get(item.type) ?? [];group.push(item);collected.set(item.type,group);}
    return [...collected.entries()];
  },[results]);
  const shown=groups.flatMap(([,items])=>items);
  function select(target:SearchTarget){
    const term=query.trim();
    if(term){const next=[term,...recent.filter(item=>item.toLowerCase()!==term.toLowerCase())].slice(0,5);setRecent(next);try{localStorage.setItem(storageKey,JSON.stringify(next));}catch{}}
    onNavigate(target);onClose();
  }
  function clearRecent(){setRecent([]);try{localStorage.removeItem(storageKey);}catch{}}
  return <Sheet title="Search your study space" onClose={onClose}>
    <label className="catalog-search"><Search size={20} aria-hidden="true"/><span className="sr-only">Search subjects and your saved work</span><input type="search" role="combobox" aria-autocomplete="list" aria-expanded={shown.length>0} aria-controls="global-search-results" aria-activedescendant={shown[index]?`global-search-result-${index}`:undefined} autoFocus value={query} placeholder="Search by subject, code or keyword" onChange={event=>{setQuery(event.target.value);setIndex(0)}} onKeyDown={event=>{
      if(event.key==="ArrowDown" && shown.length){event.preventDefault();setIndex(current=>Math.min(shown.length-1,current+1));}
      if(event.key==="ArrowUp" && shown.length){event.preventDefault();setIndex(current=>Math.max(0,current-1));}
      if(event.key==="Enter" && shown[index]){event.preventDefault();select(shown[index].target);}
    }}/></label>
    <p className="catalog-count" aria-live="polite">{query?`${shown.length} ${shown.length===1?"result":"results"}${shown.length===20?" shown":""}`:"Search subjects, papers, notes, objectives and saved work."}</p>
    {!query && recent.length ? <div className="v3-search-recent"><div><strong>Recent searches</strong><button className="v3-text-button" type="button" onClick={clearRecent}>Clear</button></div>{recent.map(term=><button className="v3-choice" type="button" key={term} onClick={()=>{setQuery(term);setIndex(0)}}>{term}</button>)}<p className="v3-muted">Recent searches stay on this device.</p></div> : null}
    <div className="v3-search-results" id="global-search-results" role="listbox" aria-label="Search results">
      {groups.map(([type,items])=><div role="group" aria-label={type} key={type}><h3>{type}</h3>{items.map(item=>{const i=shown.indexOf(item);return <button id={`global-search-result-${i}`} role="option" aria-selected={i===index} key={item.id} type="button" className={i===index?"is-active":""} onMouseEnter={()=>setIndex(i)} onClick={()=>select(item.target)}><span><strong>{item.title}</strong><small>{item.detail}</small></span><em>{item.type}</em></button>})}</div>)}
    </div>
    {query&&!shown.length?<p className="v3-muted">No results found. Try a different term.</p>:null}
  </Sheet>;
}
