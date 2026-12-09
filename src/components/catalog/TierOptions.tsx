"use client";
import { getTierDetails, type Subject } from "@/lib/catalog";

type Tier = "Core" | "Extended" | "undecided" | "Not applicable";
export function TierOptions({subject,value="undecided",onChange,readOnly=false}:{subject:Subject;value?:Tier;onChange?:(tier:Tier)=>void;readOnly?:boolean}) {
  const details=getTierDetails(subject.code);
  return <div>
    {details ? <p className="v3-muted">Ranges and papers from the {subject.syllabus_years} syllabus. Confirm your entry with your school.{details.availability ? <> {details.availability}</> : null}</p> : <p className="v3-muted">Check the syllabus for grade ranges and paper choices.</p>}
    <div className="tier-choices v3-tier-options">
      {(["Core","Extended","undecided"] as const).filter(tier=>!readOnly || tier!=="undecided").map(tier=>{
        const description=tier==="Core" ? details && `Grades ${details.core} · ${details.corePapers}` : tier==="Extended" ? details && `Grades ${details.extended} · ${details.extendedPapers}` : "Choose later; your other subjects and tools still work.";
        return readOnly ? <div className="v3-choice v3-tier-choice" key={tier}><strong>{tier}</strong>{description?<small>{description}</small>:null}</div> : <button type="button" key={tier} className={`v3-choice v3-tier-choice ${value===tier?"is-selected":""}`} aria-pressed={value===tier} onClick={()=>onChange?.(tier)}><strong>{tier==="undecided"?"Not sure yet":tier}</strong>{description?<small>{description}</small>:null}</button>;
      })}
    </div>
  </div>;
}
