import Link from "next/link";
import { SignInButton } from "@/components/auth/SignInButton";
import { LandingStickyBar } from "@/components/landing/LandingStickyBar";
import { Logo } from "@/components/ui/Logo";
import { Reveal } from "@/components/ui/Reveal";
import { footer, home, site } from "@/content";

/** Public Cambridge-only homepage: one clear action, sign in with Google. */
export function HomeContent() {
  return (
    <main className="landing-shell">
      <header className="landing-header">
        <Link href="/" aria-label={`${site.name} home`} className="landing-brand"><Logo className="w-32" /></Link>
        <div className="landing-board-tag"><span aria-hidden="true" />{home.boardTag}</div>
      </header>
      <LandingStickyBar />

      <section className="landing-hero" aria-labelledby="landing-title">
        <Reveal className="landing-copy">
          <p className="landing-eyebrow"><span>{home.eyebrow}</span><i aria-hidden="true" /></p>
          <h1 id="landing-title" className="landing-title">{home.titleLead}<br /><span className="title-script">{home.titleMark}</span></h1>
          <p className="landing-intro">{home.intro}</p>
          <div className="landing-action"><SignInButton /><span>{home.signInNote}</span></div>
          <p className="landing-trust"><span aria-hidden="true">✳</span>{home.trustLine}</p>
        </Reveal>

        <Reveal delay={120} className="landing-demo-wrap">
          <ElectricityWorkedExample />
        </Reveal>
      </section>

      <section className="landing-principles" aria-label="What makes Y-Paper useful">
        <div><span>01</span><strong>Cambridge, kept focused</strong><small>Only the IGCSE subjects you actually study.</small></div>
        <div><span>02</span><strong>Your progress, in one place</strong><small>Topics, practice marks, notes and a plan.</small></div>
        <div><span>03</span><strong>Papers stay at their source</strong><small>Open verified links; no copied or stored PDFs.</small></div>
      </section>

      <section id="features" className="landing-method" aria-label={home.methodHeading}>
        <div className="landing-method__intro"><p className="landing-eyebrow">{home.methodEyebrow}</p><h2>{home.methodHeading}</h2></div>
        <div className="landing-method__steps">
          {home.methodSteps.map((step, index) => <article className="method-step" key={step.title}>
            <span className="method-step__number">0{index + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div>
          </article>)}
        </div>
      </section>

      <section className="landing-final-cta" aria-labelledby="landing-final-title">
        <div><p className="landing-eyebrow">A better next session starts here</p><h2 id="landing-final-title">Make space for the work that matters.</h2><p>Set up once, then keep your revision moving—one topic, one paper, one session at a time.</p></div>
        <div className="landing-final-action"><SignInButton /><span>Private to your Google account</span></div>
        <OpticalLens idPrefix="final" />
      </section>

      <footer className="landing-footer">
        <Link href="/" aria-label={`${site.name} home`} className="landing-brand landing-brand--footer"><Logo className="w-32" /></Link>
        <p>{home.footerNote}</p>
        <nav aria-label="Legal links">{footer.links.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}</nav>
        <span className="landing-copyright">{site.copyright}</span>
      </footer>
    </main>
  );
}

function ElectricityWorkedExample() {
  return (
    <div className="worked-card" role="group" aria-label={home.artLabel}>
      <div className="worked-card__chrome">
        <span className="worked-card__brand"><span className="worked-card__seal">Y</span>Y-PAPER <i>/</i> CAMBRIDGE IGCSE</span>
        <span className="worked-card__tag">{home.exampleTag}</span>
      </div>

      <div className="worked-paper">
        <div className="worked-paper__heading">
          <div><span className="worked-paper__course">{home.exampleCourse}</span><h2>{home.exampleTopic}</h2></div>
          <span className="worked-paper__marks">[3]</span>
        </div>
        <p className="worked-paper__question">{home.exampleQuestion}</p>

        <div className="given-values">
          <span className="given-values__label">{home.givenValuesLabel}</span>
          <div className="given-values__grid">
            <div className="given-value"><span>{home.voltageLabel}</span><strong>1.4 V</strong></div>
            <div className="given-value"><span>{home.currentLabel}</span><strong>0.26 A</strong></div>
          </div>
          <OpticalLens idPrefix="example" />
        </div>

        <div className="worked-solution" aria-label={home.solutionLabel}>
          <p className="worked-solution__label">{home.solutionLabel}</p>
          <div className="solution-line"><span className="solution-step">1</span><span className="solution-hand">R = V ÷ I</span></div>
          <div className="solution-line"><span className="solution-step">2</span><span className="solution-hand">R = 1.4 ÷ 0.26 ≈ <span className="answer-sweep"><span className="answer-write"><strong className="answer-write__text">5.4 Ω</strong><PencilIcon /></span></span></span></div>
        </div>
        <div className="worked-paper__foot"><span>{home.exampleDisclaimer} <a href={home.exampleSourceUrl} target="_blank" rel="noopener noreferrer">{home.sourceQuestionLink} ↗</a></span><span className="worked-paper__hand">{home.handNote}</span></div>
      </div>
      <div className="worked-card__edge" aria-hidden="true" />
    </div>
  );
}

function PencilIcon() {
  return (
    <svg className="answer-pencil" viewBox="0 0 50 14" aria-hidden="true">
      <path d="M3 7 37 2l7 5-7 5L3 8Z" fill="#FEF0F0" stroke="#5D022A" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="m3 7-2 1 2 1" fill="#fff" stroke="#5D022A" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="m37 2 2-1 7 5-2 1" fill="none" stroke="#5D022A" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="m8 7 27-4" stroke="#5D022A" strokeOpacity=".55" strokeWidth=".8" />
    </svg>
  );
}

function OpticalLens({ idPrefix }: { idPrefix: string }) {
  return (
    <svg className="optical-lens" viewBox="0 0 164 164" aria-hidden="true">
      <defs>
        <clipPath id={`lens-clip-${idPrefix}`}><circle cx="71" cy="68" r="48" /></clipPath>
        <filter id={`lens-bend-${idPrefix}`} x="0" y="0" width="164" height="164" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.016 0.026" numOctaves="1" seed="4" result="liquid" />
          <feDisplacementMap in="SourceGraphic" in2="liquid" scale="7" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g clipPath={`url(#lens-clip-${idPrefix})`}>
        <circle cx="71" cy="68" r="48" fill="#fff" fillOpacity=".12" />
        <g transform="translate(-4 -3) scale(1.1)" filter={`url(#lens-bend-${idPrefix})`} opacity=".94">
          <path d="M31 47h73M31 54h73M31 61h73" stroke="#5D022A" strokeWidth="1.5" />
          <path d="M49 72c13-14 29-14 43 0s29 14 42 0" stroke="#FEF0F0" strokeWidth="5" />
        </g>
        <circle cx="71" cy="68" r="47" fill="#fff" fillOpacity=".13" />
        <path d="M37 34c10-10 23-15 37-15" stroke="#fff" strokeOpacity=".96" strokeWidth="3" strokeLinecap="round" />
        <path d="M108 88c-5 13-16 22-29 26" stroke="#5D022A" strokeOpacity=".68" strokeWidth="2" strokeLinecap="round" />
      </g>
      <circle cx="71" cy="68" r="48" fill="none" stroke="#fff" strokeOpacity=".95" strokeWidth="2.4" />
      <circle cx="71" cy="68" r="51" fill="none" stroke="#5D022A" strokeOpacity=".72" strokeWidth="1" />
      <path d="m106 104 39 39" stroke="#5D022A" strokeWidth="10" strokeLinecap="round" />
      <path d="m106 104 39 39" stroke="#fff" strokeOpacity=".82" strokeWidth="4" strokeLinecap="round" />
      <path d="m109 108 34 34" stroke="#FEF0F0" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}
