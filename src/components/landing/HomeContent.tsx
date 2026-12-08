import Link from "next/link";
import { SignInButton } from "@/components/auth/SignInButton";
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

      <section className="landing-method" aria-label={home.methodHeading}>
        <div className="landing-method__intro"><p className="landing-eyebrow">{home.methodEyebrow}</p><h2>{home.methodHeading}</h2></div>
        <div className="landing-method__steps">
          {home.methodSteps.map((step, index) => <article className="method-step" key={step.title}>
            <span className="method-step__number">0{index + 1}</span><div><h3>{step.title}</h3><p>{step.detail}</p></div>
          </article>)}
        </div>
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
          <span className="worked-paper__marks">[2]</span>
        </div>
        <p className="worked-paper__question">{home.exampleQuestion}</p>

        <div className="circuit-box">
          <span className="circuit-box__label">{home.circuitLabel}</span>
          <svg className="circuit-diagram" viewBox="0 0 480 150" role="img" aria-labelledby="circuit-title circuit-description">
            <title id="circuit-title">Simple series circuit</title>
            <desc id="circuit-description">A 6.0 volt cell connected in series to a 3.0 ohm resistor, with current I flowing clockwise.</desc>
            <path d="M66 28H205M275 28H414V122H218M178 122H66V28" fill="none" stroke="#5D022A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M205 28l10-7v14l10-14v14l10-14v14l10-7h30" fill="none" stroke="#5D022A" strokeWidth="3" strokeLinejoin="round" />
            <path d="M184 106v32M205 113v18" stroke="#5D022A" strokeWidth="3" strokeLinecap="round" />
            <path d="M112 28h42" stroke="#5D022A" strokeWidth="2" strokeLinecap="round" />
            <path d="m146 21 9 7-9 7" fill="none" stroke="#5D022A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <text x="126" y="17" fill="#5D022A" fontFamily="Inter Variable, sans-serif" fontSize="13">I</text>
            <text x="175" y="151" fill="#5D022A" fontFamily="Inter Variable, sans-serif" fontSize="13">6.0 V</text>
            <text x="214" y="58" fill="#5D022A" fontFamily="Inter Variable, sans-serif" fontSize="13">3.0 Ω</text>
          </svg>
          <OpticalLens />
        </div>

        <div className="worked-solution" aria-label={home.solutionLabel}>
          <p className="worked-solution__label">{home.solutionLabel}</p>
          <div className="solution-line"><span className="solution-step">1</span><span className="solution-hand">I = V ÷ R</span></div>
          <div className="solution-line"><span className="solution-step">2</span><span className="solution-hand">I = 6.0 ÷ 3.0 = <span className="answer-sweep"><strong>2.0 A</strong></span></span></div>
        </div>
        <div className="worked-paper__foot"><span>{home.exampleDisclaimer}</span><span className="worked-paper__hand">{home.handNote}</span></div>
      </div>
      <div className="worked-card__edge" aria-hidden="true" />
    </div>
  );
}

function OpticalLens() {
  return (
    <svg className="optical-lens" viewBox="0 0 164 164" aria-hidden="true">
      <defs>
        <clipPath id="lens-clip"><circle cx="71" cy="68" r="48" /></clipPath>
        <filter id="lens-bend" x="10" y="5" width="122" height="122" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.016 0.026" numOctaves="1" seed="4" result="liquid" />
          <feDisplacementMap in="SourceGraphic" in2="liquid" scale="7" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g clipPath="url(#lens-clip)">
        <circle cx="71" cy="68" r="48" fill="#fff" fillOpacity=".12" />
        <g transform="translate(-4 -3) scale(1.1)" filter="url(#lens-bend)" opacity=".94">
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
