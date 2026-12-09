"use client";
import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw } from "lucide-react";

const lines = ["R = R₁ + R₂ = 4.0 + 8.0 = 12 Ω", "I = V / R = 12 / 12 = 1.0 A", "V = I × R₂ = 1.0 × 8.0 = 8.0 V"];
export function HeroExample() {
  const stage = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const [played,setPlayed] = useState(false);
  const [running,setRunning] = useState(false);
  const [reduced,setReduced] = useState(false);
  const [mobile,setMobile] = useState(false);
  const initialized = useRef(false);
  const visible = useRef(false);
  const paintRef = useRef(0);
  const tickRef = useRef<(() => void) | null>(null);
  const sequenceStarted = useRef(false);
  function draw(time: number) {
    const root=stage.current; if (!root) return;
    const windows = [[520,2040],[2160,3380],[3500,4680]];
    windows.forEach(([start,end],i) => {
      const line=root.querySelector<HTMLElement>(`[data-line="${i}"]`);
      const progress=Math.max(0,Math.min(1,(time-start)/(end-start)));
      if(line) line.style.clipPath = `inset(0 ${100-progress*100}% 0 0)`;
    });
    const active = time < 2100 ? 0 : time < 3440 ? 1 : 2;
    const [start,end]=windows[active]; const progress=Math.max(0,Math.min(1,(time-start)/(end-start)));
    const pencil=root.querySelector<HTMLElement>(".hero-pencil");
    const line=root.querySelector<HTMLElement>(`[data-line="${active}"]`);
    const writing=root.querySelector<HTMLElement>(".hero-writing");
    if(pencil && line && writing){pencil.style.opacity=time>=400&&time<5300?"1":"0";pencil.style.transform=`translate(${Math.min(line.offsetWidth*progress,line.offsetWidth)-8}px, ${line.offsetTop - 54}px) rotate(18deg)`;}
    const answer=root.querySelector<HTMLElement>(".hero-answer-highlight");
    if(answer) answer.style.transform=`scaleX(${Math.max(0,Math.min(1,(time-4880)/240))})`;
  }
  function finish() { draw(5400); setRunning(false); setPlayed(true); cancelAnimationFrame(paintRef.current); }
  function start() {
    if (!stage.current || reduced) return;
    animation.current?.cancel(); cancelAnimationFrame(paintRef.current);
    sequenceStarted.current=true; setRunning(true); setPlayed(false); draw(0);
    const clock=stage.current.animate([{opacity:1},{opacity:1}],{duration:5400,fill:"forwards",easing:"linear"});
    animation.current=clock;
    const tick=()=>{const time=Number(clock.currentTime ?? 0); draw(time); if(time<5400 && clock.playState!=="idle") paintRef.current=requestAnimationFrame(tick); else finish();};
    tickRef.current=tick;
    clock.onfinish=finish;
    paintRef.current=requestAnimationFrame(tick);
  }
  useEffect(() => {
    const rm=window.matchMedia("(prefers-reduced-motion: reduce)");
    const sm=window.matchMedia("(max-width: 767px)");
    const update=()=>{setReduced(rm.matches || ["1","2"].includes(document.documentElement.dataset.motion ?? "")); setMobile(sm.matches);};
    update();rm.addEventListener("change",update);sm.addEventListener("change",update);
    const observer=new IntersectionObserver(([entry])=>{
      visible.current=entry.intersectionRatio>=.5;
      if(visible.current && !sm.matches && !rm.matches && !["1","2"].includes(document.documentElement.dataset.motion ?? "") && !initialized.current){initialized.current=true; start();}
      else if(animation.current && sequenceStarted.current){if(!visible.current){animation.current.pause();cancelAnimationFrame(paintRef.current);} else if(document.visibilityState==="visible" && animation.current.playState==="paused"){animation.current.play();if(tickRef.current)paintRef.current=requestAnimationFrame(tickRef.current);}}
    },{threshold:[0,.5]});
    if(stage.current) observer.observe(stage.current);
    const visibility=()=>{if(!animation.current || !sequenceStarted.current) return; if(document.hidden){animation.current.pause();cancelAnimationFrame(paintRef.current);} else if(visible.current && animation.current.playState==="paused"){animation.current.play();if(tickRef.current)paintRef.current=requestAnimationFrame(tickRef.current);}};
    document.addEventListener("visibilitychange",visibility);
    return ()=>{observer.disconnect();rm.removeEventListener("change",update);sm.removeEventListener("change",update);document.removeEventListener("visibilitychange",visibility);animation.current?.cancel();cancelAnimationFrame(paintRef.current);};
    // The sequence is mounted once; media-query listeners keep browser preferences current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);
  return <div className="hero-stage-outer">
    <div className="hero-tablet" ref={stage}>
      <div className="hero-tablet-screen">
        <div className="hero-paper-header"><span>Y-PAPER <i>/</i> EXAMPLE WORKING</span><span>PHYSICS · 0625</span></div>
        <div className="hero-paper">
          <div className="hero-paper-heading"><div><p>PHYSICS <span> / </span> ELECTRICITY</p><h2>Show your working.</h2></div><span className="hero-paper-marks">5 marks</span></div>
          <p className="hero-question"><strong>4</strong> A student connects a 12 V battery, a 4.0 Ω resistor and an 8.0 Ω resistor in series. An ammeter is connected in the circuit and a voltmeter is connected across the 8.0 Ω resistor.</p>
          <Circuit />
          <div className="hero-question-parts"><span>(a) Calculate the total resistance. <b>[1]</b></span><span>(b) Calculate the current. <b>[2]</b></span><span>(c) Calculate the potential difference across the 8.0 Ω resistor. <b>[2]</b></span></div>
          <div className="hero-writing" aria-hidden="true"><span className="hero-writing-label">WORKING</span>{lines.map((line,i)=><div className="hero-writing-line" data-line={i} key={line}>{i===2?<><span className="hero-answer-highlight" />{line}</>:line}</div>)}<svg className="hero-pencil" viewBox="0 0 18 96"><path d="M3 12h12v62L9 90 3 74z" fill="var(--brand)" stroke="var(--ink)"/><path d="M3 12h12V5a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3z" fill="var(--brand-soft)" stroke="var(--ink)"/><path d="M3 74h12L9 90z" fill="var(--bg)" stroke="var(--ink)"/></svg></div>
        </div>
      </div>
    </div>
    <div className="hero-stage-controls"><span>An original y-Paper example, not an exam paper.</span>{!reduced ? <button type="button" className="v3-text-button" onClick={start} disabled={running}>{mobile && !played ? <Play size={15}/> : <RotateCcw size={15}/>} {mobile && !played ? "Play" : "Replay"}</button> : null}</div>
    <details className="hero-details"><summary>Show the working</summary><ol>{lines.map(line=><li key={line}>{line}</li>)}</ol></details>
  </div>;
}
function Circuit(){return <svg className="hero-circuit" viewBox="0 0 320 145" role="img" aria-label="A 12 volt battery, an ammeter, and 4 and 8 ohm resistors in series. A voltmeter is connected in parallel with the 8 ohm resistor."><g fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M25 35v15m0 18v43h270V35h-20M25 35h66m36 0h32m36 0h48"/><path d="M91 25h36v20H91zM159 25h36v20h-36z"/><circle cx="259" cy="35" r="16"/><path d="M159 35v35h21m30 0h25V35"/><circle cx="195" cy="70" r="15"/><path d="M16 50h18M20 58h10M16 66h18" stroke="var(--brand)"/></g><g fill="var(--ink)" fontFamily="Inter, sans-serif" fontSize="11" textAnchor="middle"><text x="109" y="18">4.0 Ω</text><text x="177" y="18">8.0 Ω</text><text x="259" y="39">A</text><text x="195" y="74">V</text><text x="25" y="130">12 V</text></g></svg>}
