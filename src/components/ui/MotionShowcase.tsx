"use client";
import { useState } from "react";
import { Check } from "lucide-react";
export function MotionShowcase(){const [done,setDone]=useState([false,false,false]);return <div className="v3-motion-grid">{["Full motion","Reduced motion","Still"].map((label,i)=><section className="v3-panel v3-tool-panel" data-demo-motion={i} key={label}><h2>{label}</h2><p className="v3-muted">Level {i}</p><button type="button" className={`v3-motion-task ${done[i]?"is-done":""}`} onClick={()=>setDone(current=>current.map((value,j)=>i===j?!value:value))}><span><Check size={15}/></span><strong>{done[i]?"Done today":"Review one topic"}</strong></button></section>)}</div>}
