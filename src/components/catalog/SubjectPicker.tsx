"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, ExternalLink, Search } from "lucide-react";
import { catalog, componentDescriptions, materialDomain, searchSubjectGroups, subjectGroups, type Subject, type SubjectGroup } from "@/lib/catalog";
import { Sheet } from "@/components/ui/Sheet";
import { TierOptions } from "@/components/catalog/TierOptions";

type Tier = "Core" | "Extended" | "undecided" | "Not applicable";
type Props = {
  selected?: string[];
  onChange?: (selected: string[]) => void;
  tiers?: Record<string, Tier>;
  onTierChange?: (id: string, tier: Tier) => void;
  examDates?: Record<string, string>;
  onExamDateChange?: (id: string, date: string) => void;
  readOnly?: boolean;
  autoFocus?: boolean;
  compact?: boolean;
  initialSearch?: string;
};

export function SubjectPicker({ selected = [], onChange, tiers = {}, onTierChange, examDates = {}, onExamDateChange, readOnly = false, autoFocus = false, compact = false, initialSearch = "" }: Props) {
  const [search, setSearch] = useState(initialSearch);
  const [category, setCategory] = useState("all");
  const [openGroup, setOpenGroup] = useState<SubjectGroup | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabs = [{id:"all",label:"All"}, ...catalog.categories];
  const groups = useMemo(() => searchSubjectGroups(search, subjectGroups.filter(group => category === "all" || group.category === category)), [search, category]);
  const resultCount = groups.reduce((sum, group) => sum + group.variants.length, 0);
  function toggle(group: SubjectGroup) {
    if (!onChange) return;
    const existing = group.variants.filter(v => selected.includes(v.id));
    onChange(existing.length ? selected.filter(id => !existing.some(v => v.id === id)) : [...selected, group.variants[0].id]);
  }
  function selectVariant(group: SubjectGroup, variant: Subject) {
    if (!onChange) return;
    const keep = selected.filter(id => !group.variants.some(v => v.id === id));
    onChange([...keep, variant.id]);
  }
  return <div className={`catalog-picker${compact ? " catalog-picker--compact" : ""}`}>
    <label className="catalog-search"><Search size={20} strokeWidth={1.5} aria-hidden="true"/><span className="sr-only">Search Cambridge IGCSE subjects or syllabus codes</span><input autoFocus={autoFocus} type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search subjects or syllabus code" /></label>
    <div className="catalog-tabs" role="tablist" aria-label="Curriculum area">
      {tabs.map((tab,index) => <button type="button" key={tab.id} ref={node => {tabRefs.current[index] = node;}} role="tab" aria-selected={category === tab.id} tabIndex={category === tab.id ? 0 : -1} onClick={() => setCategory(tab.id)} onKeyDown={event => {
        if (!["ArrowLeft","ArrowRight","Home","End"].includes(event.key)) return;
        event.preventDefault(); const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
        setCategory(tabs[next].id); tabRefs.current[next]?.focus(); tabRefs.current[next]?.scrollIntoView({block:"nearest",inline:"nearest"});
      }}>{tab.label}<span>{tab.id === "all" ? catalog.subjects.length : catalog.subjects.filter(s => s.category === tab.id).length}</span></button>)}
    </div>
    <p className="catalog-count" aria-live="polite">{resultCount} {resultCount === 1 ? "syllabus" : "syllabuses"}{search ? " found" : ""}{!readOnly ? ` · ${selected.length} selected` : ""}</p>
    <div className="catalog-list" role="tabpanel">
      {groups.length ? groups.map(group => {
        const active = group.variants.find(variant => selected.includes(variant.id));
        return <div className={`catalog-row${active ? " is-selected" : ""}`} key={group.id}>
          {readOnly ? <button type="button" className="catalog-row-main" onClick={() => setOpenGroup(group)}><span className="catalog-row-copy"><strong>{group.name}</strong><small>{group.variants.map(v => v.code).join(" · ")}{group.variants.length > 1 ? " · variants" : ""}</small></span></button> : <label className="catalog-row-main"><input type="checkbox" checked={!!active} onChange={() => toggle(group)}/><span className="catalog-row-copy"><strong>{group.name}</strong><small>{group.variants.map(v => v.code).join(" · ")}{active && active.code !== group.variants[0].code ? ` · ${active.variant}` : ""}</small></span></label>}
          {group.variants.some(v => v.new_in_listing) ? <span className="v3-chip">New</span> : null}
          <button type="button" className="catalog-detail-button" onClick={() => setOpenGroup(group)} aria-label={`View ${group.name} details`}><ChevronRight size={20} strokeWidth={1.5} /></button>
        </div>;
      }) : <div className="v3-empty"><strong>No matching Cambridge IGCSE subjects.</strong><p>Try another name or code, or choose a curriculum area above.</p></div>}
    </div>
    <p className="catalog-source">Subject data from Cambridge International, checked 9 December 2026. Dual-group subjects are counted once in their first listed area; Commerce appears under Other.</p>
    {openGroup ? <SubjectDetails group={openGroup} active={openGroup.variants.find(v => selected.includes(v.id))} readOnly={readOnly} onSelect={variant => selectVariant(openGroup, variant)} tiers={tiers} onTierChange={onTierChange} examDates={examDates} onExamDateChange={onExamDateChange} onClose={() => setOpenGroup(null)} /> : null}
  </div>;
}

export function SubjectDetails({ group, active, readOnly = false, onSelect, tiers = {}, onTierChange, examDates = {}, onExamDateChange, onClose }: { group: SubjectGroup; active?: Subject; readOnly?: boolean; onSelect?: (subject: Subject) => void; tiers?: Record<string,Tier>; onTierChange?: (id:string,tier:Tier) => void; examDates?:Record<string,string>; onExamDateChange?: (id:string,date:string) => void; onClose:() => void }) {
  const [previewCode, setPreviewCode] = useState(active?.code ?? group.variants[0].code);
  const subject = group.variants.find(v => v.code === previewCode) ?? group.variants[0];
  const components = componentDescriptions(subject);
  const tier = tiers[subject.id] ?? "undecided";
  return <Sheet title={group.name} onClose={onClose}>
    <p className="v3-muted">Cambridge IGCSE · <bdi>{subject.code}</bdi> · {subject.syllabus_years}</p>
    {group.variants.length > 1 ? <fieldset className="detail-section"><legend>Choose a syllabus code</legend><p className="v3-muted">Check your entry sheet; variants can use different grading or speaking arrangements.</p><div className="variant-list">{group.variants.map(variant => <button type="button" key={variant.code} className={`v3-choice ${previewCode === variant.code ? "is-selected" : ""}`} aria-pressed={previewCode === variant.code} onClick={() => {setPreviewCode(variant.code); if (!readOnly && active) onSelect?.(variant);}}><strong>{variant.code}</strong><span>{variant.variant === "standard" ? "A*–G" : variant.variant}</span></button>)}</div></fieldset> : null}
    {!readOnly && onSelect && !active ? <button className="v3-button v3-button--primary detail-add" onClick={() => onSelect(subject)} type="button">Add this subject</button> : null}
    {subject.tiers.length ? <fieldset className="detail-section"><legend>Core or Extended</legend><TierOptions subject={subject} value={tier} readOnly={readOnly || !active} onChange={value=>onTierChange?.(subject.id,value)}/></fieldset> : null}
    <section className="detail-section"><h3>What you sit</h3><p className="v3-muted">Component codes: {subject.component_codes || "See syllabus"}</p>{components.length ? <ul className="detail-components">{components.map((component,index) => <li key={`${component}-${index}`}>{component}</li>)}</ul> : <p className="v3-muted">See the syllabus for this subject’s components.</p>}</section>
    <section className="detail-section"><h3>Materials</h3><div className="material-list"><MaterialLink title={`Syllabus · ${subject.syllabus_years}`} url={subject.syllabus_pdf} verifiedAt={subject.verified_at}/><MaterialLink title="Official past papers" url={subject.past_papers_page} verifiedAt={subject.verified_at}/><MaterialLink title="Grade thresholds" url={subject.grade_thresholds_page} verifiedAt={subject.verified_at}/></div>{subject.past_papers_published.startsWith("no") ? <p className="v3-muted">Cambridge has not published past papers for this syllabus yet.</p> : null}{subject.o_level.startsWith("Also") ? <p className="v3-muted">{subject.o_level}. This is a separate syllabus.</p> : null}</section>
    {!readOnly && active ? <section className="detail-section"><h3>Your exam</h3><label className="v3-label">Exam date <span className="v3-muted">(optional)</span><input className="v3-input" type="date" value={examDates[subject.id] ?? ""} onChange={event => onExamDateChange?.(subject.id,event.target.value)}/></label></section> : null}
    {!readOnly && active ? <button type="button" className="v3-button v3-button--secondary detail-done" onClick={onClose}>Done</button> : null}
  </Sheet>;
}
type LinkCheck = {status:number|null; checkedAt:string};
const linkCheckKey = "y-paper:material-checks:v1";
const isFresh = (date:string) => {const time=Date.parse(date);return Number.isFinite(time) && time<=Date.now() && Date.now()-time < 24*60*60*1000;};
function cachedCheck(url:string):LinkCheck|null {
  try {const value=JSON.parse(localStorage.getItem(linkCheckKey) ?? "{}")[url] as LinkCheck|undefined;return value && isFresh(value.checkedAt) && (value.status===null || typeof value.status==="number") ? value : null;} catch {return null;}
}
function saveCheck(url:string,check:LinkCheck) {
  try {const saved=JSON.parse(localStorage.getItem(linkCheckKey) ?? "{}");saved[url]=check;localStorage.setItem(linkCheckKey,JSON.stringify(saved));} catch { /* the check still applies for this visit */ }
}
export function MaterialLink({ title, url, verifiedAt, httpStatus }: { title:string; url:string; verifiedAt:string; httpStatus?:number|null }) {
  // The supplied seed records a date, not a time; treating midnight UTC as its
  // expiry is conservative. Never call a stale seed a current 200 response.
  const [check,setCheck]=useState<LinkCheck>({status:httpStatus !== undefined ? httpStatus : isFresh(verifiedAt) ? 200 : null,checkedAt:verifiedAt});
  const [busy,setBusy]=useState(false);
  async function retry(){
    setBusy(true);
    try {
      const response=await fetch("/api/material-check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({url})});
      const result=await response.json() as {status:number|null;checkedAt:string};
      const next={status:typeof result.status==="number"?result.status:null,checkedAt:result.checkedAt || new Date().toISOString()};
      setCheck(next);saveCheck(url,next);
    } catch {const next={status:null,checkedAt:new Date().toISOString()};setCheck(next);saveCheck(url,next);}
    finally {setBusy(false);}
  }
  useEffect(()=>{
    if (httpStatus !== undefined) {setCheck({status:httpStatus,checkedAt:verifiedAt});return;}
    const saved=cachedCheck(url);
    if(saved) {setCheck(saved);return;}
    if(!isFresh(verifiedAt)) {setCheck({status:null,checkedAt:verifiedAt});void retry();}
  // Check only when the material changes; a retry is an explicit user action.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[url,verifiedAt,httpStatus]);
  const checked=check.checkedAt.slice(0,10);
  if(check.status===null || check.status<200 || check.status>=400) return <div className="material-row"><span><strong>{title}</strong><small>Checking this link · {materialDomain(url)} · last checked {checked}</small></span><button type="button" className="v3-text-button" disabled={busy} onClick={()=>void retry()}>{busy?"Checking…":"Retry"}</button></div>;
  return <a className="material-row" href={url} target="_blank" rel="noopener noreferrer"><span><strong>{title}</strong><small>{materialDomain(url)} · checked {checked}</small></span><ExternalLink size={18} strokeWidth={1.5} aria-label="Opens on another site"/></a>;
}
