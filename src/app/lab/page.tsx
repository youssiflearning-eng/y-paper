"use client";

import { useEffect, useState } from "react";
import { LiquidGlass } from "@/components/glass/LiquidGlass";
import { GlassScene } from "@/components/glass/GlassScene";
import { glassTokenStyles, type GlassTier } from "@/components/glass/tokens";
import { Logo } from "@/components/ui/Logo";

const backdrops = [
  { id: "stripes", label: "01 · Lines & grid", detail: "A straight grid makes edge warping easy to inspect." },
  { id: "fields", label: "02 · Colour fields", detail: "Burgundy, blush and white reveal colour separation." },
  { id: "paper", label: "03 · Paper & type", detail: "Opaque reading sheets stay sharp behind the rim." },
  { id: "bright", label: "04 · Bright scene", detail: "High-key fields expose the highlight and lens edge." },
] as const;

const tiers: GlassTier[] = ["A", "B", "C"];

export default function GlassLabPage() {
  const [backdrop, setBackdrop] = useState<(typeof backdrops)[number]["id"]>("stripes");
  const [interactionTier, setInteractionTier] = useState<GlassTier>("A");
  const [dark, setDark] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);
  const [segment, setSegment] = useState("Core");
  const [range, setRange] = useState(35);
  const [showNotice, setShowNotice] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notice, setNotice] = useState(false);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
        setShowNotice(false);
        setModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  return (
    <main className="glass-lab" data-theme={dark ? "dark" : "light"}>
      <style>{glassTokenStyles}</style>
      <header className="glass-lab-header">
        <a href="/" aria-label="Y-Paper home"><Logo className="glass-lab-logo" /></a>
        <div className="glass-lab-header-actions">
          <span className="glass-lab-phase">PHASE 0 <i>·</i> OPTICS TEST</span>
          <button type="button" className="glass-lab-theme" onClick={() => setDark((value) => !value)} aria-pressed={dark}>{dark ? "Light desk" : "Dark desk"}</button>
        </div>
      </header>

      <section className="glass-lab-intro">
        <div className="glass-lab-intro-copy">
          <p className="glass-lab-kicker">Y-PAPER · GLASS LABORATORY</p>
          <h1>Let the edge<br /><span>do the talking.</span></h1>
          <p className="glass-lab-lede">A controlled optical test: the center stays clear; only the curved bezel refracts the scene. Compare the Chromium refraction pass with the cross-browser and accessibility fallbacks.</p>
        </div>
        <div className="glass-lab-legend"><span><i className="legend-lens" /> optical edge</span><span><i className="legend-paper" /> opaque paper</span><span><i className="legend-line" /> reference grid</span></div>
      </section>

      <GlassScene dark={dark} />

      <section className="glass-lab-workbench" aria-labelledby="compare-heading">
        <div className="glass-lab-section-head">
          <div><p className="glass-lab-kicker">01 / COMPARE THE OPTICS</p><h2 id="compare-heading">One scene. Three rendering tiers.</h2></div>
          <p>Drag across a lens. Press and hold to feel the spring.</p>
        </div>

        <div className="glass-background-picker" role="group" aria-label="Choose a test background">
          {backdrops.map((item) => <button key={item.id} type="button" className={backdrop === item.id ? "is-active" : ""} aria-pressed={backdrop === item.id} onClick={() => setBackdrop(item.id)}>{item.label}</button>)}
        </div>

        <div className={`glass-test-scene glass-test-scene--${backdrop}`} aria-label={`${backdrops.find((item) => item.id === backdrop)?.label} test background`}>
          <div className="glass-scene-underlay" aria-hidden="true">
            <span className="scene-mark scene-mark--one">Y</span><span className="scene-mark scene-mark--two">°</span>
            <div className="scene-paper scene-paper--a"><small>CAIE · PRACTICE NOTE</small><b>Work through<br />the next step.</b><i /><i /><i /></div>
            <div className="scene-paper scene-paper--b"><small>FOCUS</small><b>One clear<br />idea at a time.</b><i /><i /></div>
            <div className="scene-straight-lines" />
          </div>
          <div className="glass-comparison-grid">
            {tiers.map((tier) => <article key={tier} className="glass-comparison-item">
              <div className="glass-tier-caption"><span>RENDERING TIER {tier}</span><small>{tier === "A" ? "Chromium · optical filter" : tier === "B" ? "Safari / Firefox · rim fallback" : "Reduced transparency · opaque"}</small></div>
              <LiquidGlass tier={tier} variant="card" radius={26} bezel={22} ior={1.5} thickness={12} dispersion={0.82} specular={0.82} className="glass-demo-card">
                <div className="glass-demo-plate">
                  <span className="glass-demo-eyebrow">CAMBRIDGE IGCSE · 0625</span>
                  <strong>{tier === "A" ? "Refraction" : tier === "B" ? "Edge light" : "Clear by default"}</strong>
                  <span className="glass-demo-body">{tier === "A" ? "Rim bends the grid. Center remains neutral." : tier === "B" ? "A subtle, crisp rim for WebKit and Firefox." : "Reduced transparency keeps the surface solid."}</span>
                  <span className="glass-demo-marks"><i /><i /><i /><i /><i /></span>
                </div>
                <LiquidGlass tier={tier} variant="lens" radius={34} bezel={14} ior={1.5} thickness={8} dispersion={0.5} specular={0.8} className="glass-demo-lens" label="Clear center lens with a 1.50 refractive index" style={{ position: "absolute", right: 10, bottom: 10, width: 66, height: 66 }}><span className="sr-only">Index 1.50</span></LiquidGlass>
              </LiquidGlass>
            </article>)}
          </div>
          <div className="glass-test-label"><span>{backdrops.find((item) => item.id === backdrop)?.label}</span><span>{backdrops.find((item) => item.id === backdrop)?.detail}</span></div>
        </div>

        <div className="glass-lab-tier-picker" role="group" aria-label="Select the tier for interactive controls">
          <span>INTERACTIVE CONTROL TIER</span>
          {tiers.map((tier) => <button key={tier} type="button" onClick={() => setInteractionTier(tier)} aria-pressed={interactionTier === tier}>Tier {tier}</button>)}
        </div>
      </section>

      <section className="glass-lab-components" aria-labelledby="components-heading">
        <div className="glass-lab-section-head">
          <div><p className="glass-lab-kicker">02 / TOUCH THE SYSTEM</p><h2 id="components-heading">Small controls, real material.</h2></div>
          <p>Keyboard accessible. Reduced motion and transparency are respected.</p>
        </div>
        <div className="glass-controls-grid">
          <article className="glass-control-panel">
            <span className="glass-control-title">BUTTONS · PILL · FOCUS</span>
            <div className="glass-control-row">
              <LiquidGlass tier={interactionTier} variant="pill" radius={24} bezel={12} thickness={7} dispersion={0.6} className="glass-action glass-action--primary" tint="rgba(93,2,42,.58)"><button type="button" onClick={() => setNotice(true)}>Mark topic done <span aria-hidden="true">✓</span></button></LiquidGlass>
              <LiquidGlass tier={interactionTier} variant="pill" radius={24} bezel={12} thickness={7} className="glass-action"><button type="button" onClick={() => setNotice(true)}>Save for later</button></LiquidGlass>
            </div>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">SEGMENTED CONTROL</span>
            <LiquidGlass tier={interactionTier} variant="pill" radius={32} bezel={12} thickness={6} className="glass-segmented" label="Select a tier">
              <span className="glass-segment-indicator" aria-hidden="true" style={{ transform: `translateX(${["Core", "Extended", "All"].indexOf(segment) * 100}%)` }} />
              {["Core", "Extended", "All"].map((item) => <button key={item} type="button" className={segment === item ? "is-active" : ""} aria-pressed={segment === item} onClick={() => setSegment(item)}>{item}</button>)}
            </LiquidGlass>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">SWITCH · LENS THUMB</span>
            <div className="glass-control-row">
              <button type="button" className="glass-switch-hit" role="switch" aria-checked={switchOn} onClick={() => setSwitchOn((value) => !value)} aria-label="Study reminders">
                <LiquidGlass tier={interactionTier} variant="pill" radius={99} bezel={8} thickness={7} dispersion={0.5} className={`glass-switch ${switchOn ? "is-on" : ""}`} interactive={false}><LiquidGlass tier={interactionTier} variant="circle" radius={14} bezel={7} thickness={4} dispersion={0.6} className="glass-switch-lens" interactive={false}><i /></LiquidGlass></LiquidGlass>
              </button>
              <span className="glass-control-note">Reminders {switchOn ? "on" : "off"}</span>
            </div>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">SLIDER · MAGNIFY ON GRAB</span>
            <label className="glass-range-label"><span>Glass intensity</span><output>{range}%</output><span className="glass-range"><i className="glass-range-track" /><i className="glass-range-fill" style={{ width: `${range}%` }} /><LiquidGlass tier={interactionTier} variant="circle" radius={15} bezel={7} thickness={5} dispersion={0.55} className="glass-range-lens" interactive={false} style={{ left: `${range}%` }}><i /></LiquidGlass><input type="range" min="0" max="100" value={range} aria-label="Glass intensity" onChange={(event) => setRange(Number(event.target.value))} /></span></label>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">CHIPS · TOPIC TAGS</span>
            <div className="glass-control-row">
              <LiquidGlass tier={interactionTier} variant="pill" radius={99} bezel={9} thickness={6} className="glass-chip"><button type="button" aria-pressed="true">Algebra <span>✓</span></button></LiquidGlass>
              <LiquidGlass tier={interactionTier} variant="pill" radius={99} bezel={9} thickness={6} className="glass-chip"><button type="button">Forces <span>+</span></button></LiquidGlass>
            </div>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">LENS · CIRCLE · TOOLTIP</span>
            <div className="glass-control-row">
              <LiquidGlass tier={interactionTier} variant="circle" radius={50} bezel={12} thickness={10} dispersion={0.9} className="glass-orb"><button type="button" aria-label="Open quick note">✎</button></LiquidGlass>
              <span className="glass-tooltip-wrap"><button type="button" className="glass-tooltip-trigger" aria-describedby="lab-tooltip">Hover or focus for a note</button><span className="glass-tooltip" id="lab-tooltip" role="tooltip">A short accessible hint.</span></span>
            </div>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">FLOATING TIMER · DYNAMIC PILL</span>
            <LiquidGlass tier={interactionTier} variant="pill" radius={32} bezel={14} thickness={8} dispersion={0.45} className="glass-timer"><span className="glass-timer-dot" /><strong>24:18</strong><span>Focus session</span><button type="button" aria-label="Pause focus session">Ⅱ</button></LiquidGlass>
          </article>
          <article className="glass-control-panel">
            <span className="glass-control-title">POPOVER · TOAST · COMMAND</span>
            <div className="glass-control-row glass-control-row--wrap">
              <button type="button" className="glass-lab-plain-button" onClick={() => setShowNotice((value) => !value)} aria-expanded={showNotice}>Show popover</button>
              <button type="button" className="glass-lab-plain-button" onClick={() => setModalOpen(true)}>Open sheet</button>
              <button type="button" className="glass-lab-plain-button" onClick={() => setPaletteOpen(true)}>⌘K palette</button>
              {showNotice ? <LiquidGlass tier={interactionTier} variant="card" radius={20} bezel={12} className="glass-popover"><strong>Session saved</strong><span>Your 25-minute block is in this week’s plan.</span></LiquidGlass> : null}
            </div>
          </article>
        </div>
      </section>

      <footer className="glass-lab-footer"><span>OPTICS LAB · Y-PAPER</span><p>Phase gate: inspect the edge, the fallbacks, contrast and motion before this material reaches the product.</p><a href="/">Return to Y-Paper <span aria-hidden="true">↗</span></a></footer>

      {modalOpen ? <div className="glass-modal-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}><LiquidGlass tier={interactionTier} variant="card" radius={24} bezel={16} className="glass-modal-frame"><section className="glass-modal-paper" role="dialog" aria-modal="true" aria-labelledby="glass-modal-title"><p className="glass-lab-kicker">YOUR STUDY PLAN</p><h2 id="glass-modal-title">A little more focus.</h2><p>Set aside a short block for the next topic. Your plan stays private to you.</p><button autoFocus type="button" className="glass-modal-confirm" onClick={() => setModalOpen(false)}>Sounds good</button><button type="button" className="glass-modal-close" onClick={() => setModalOpen(false)}>Close</button></section></LiquidGlass></div> : null}
      {notice ? <div className="glass-toast" role="status"><span>✓</span><div><strong>Saved to your study plan</strong><small>One small step, logged.</small></div><button type="button" aria-label="Dismiss notification" onClick={() => setNotice(false)}>×</button></div> : null}
      {paletteOpen ? <div className="glass-command-scrim" onMouseDown={(event) => { if (event.target === event.currentTarget) setPaletteOpen(false); }}><LiquidGlass tier={interactionTier} variant="card" radius={24} bezel={14} className="glass-command" label="Command palette"><label><span aria-hidden="true">⌕</span><input autoFocus aria-label="Search topics or papers" placeholder="Search topics or paper codes…" onKeyDown={(event) => { if (event.key === "Escape") setPaletteOpen(false); }} /></label><p>Try “0580/22” or “Forces”</p><button type="button" onClick={() => setPaletteOpen(false)}>Close <kbd>Esc</kbd></button></LiquidGlass></div> : null}
    </main>
  );
}
