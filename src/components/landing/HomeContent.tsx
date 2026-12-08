import Link from "next/link";
import { SignInButton } from "@/components/auth/SignInButton";
import { Logo } from "@/components/ui/Logo";
import { Reveal } from "@/components/ui/Reveal";
import { footer, home, site } from "@/content";

/** Public homepage: one clear action, sign in with Google. */
export function HomeContent() {
  return (
    <main className="landing-shell">
      <header className="landing-header">
        <Link href="/" aria-label={`${site.name} home`} className="rounded-md"><Logo className="w-28" /></Link>
        <span className="landing-header__label">{home.bottomNote}</span>
      </header>

      <section className="landing-hero" aria-labelledby="landing-title">
        <Reveal className="landing-copy">
          <p className="eyebrow">{home.eyebrow}</p>
          <h1 id="landing-title" className="landing-title">{home.titleLead}<br /><span className="sweep">{home.titleMark}</span></h1>
          <p className="landing-intro">{home.intro}</p>
          <div className="mt-8"><SignInButton /></div>
          <p className="landing-trust">{home.trustLine}</p>
        </Reveal>

        <Reveal delay={100} className="landing-art" aria-label={home.artLabel}>
          <div className="landing-art__topline"><span>Y-PAPER / CAMBRIDGE</span><span>IGCSE</span></div>
          <div className="landing-art__paper">
            <span className="font-hand text-lg">{home.artNote}</span>
            <div className="landing-art__rule" />
            <div className="landing-art__steps">
              {home.artSteps.map((step) => <div key={step.number} className="landing-art__step"><span>{step.number}</span><strong>{step.title}</strong></div>)}
            </div>
          </div>
          <div className="liquid-glass" aria-hidden="true">
            <svg viewBox="0 0 260 160" fill="none" role="presentation">
              <defs>
                <clipPath id="glass-shape"><path d="M35 81c2-36 27-61 69-62 24-1 34 11 52 11 20 0 31-15 52-10 37 9 50 38 45 73-5 38-31 57-68 55-28-1-42-13-66-10-30 4-51 12-70-7-14-13-15-28-14-50Z" /></clipPath>
                <filter id="glass-warp" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
                  <feTurbulence type="fractalNoise" baseFrequency="0.014 0.04" numOctaves="2" seed="8" result="warp" />
                  <feDisplacementMap in="SourceGraphic" in2="warp" scale="9" xChannelSelector="R" yChannelSelector="G" />
                </filter>
              </defs>
              <g clipPath="url(#glass-shape)">
                <path d="M-7 123 226 4" stroke="#FEF0F0" strokeOpacity=".24" strokeWidth="16" filter="url(#glass-warp)" />
                <path d="M-9 120 224 1" stroke="#fff" strokeOpacity=".88" strokeWidth="2.2" />
                <path d="M-4 128 229 9" stroke="#5D022A" strokeOpacity=".82" strokeWidth="2.5" />
              </g>
              <path d="M35 81c2-36 27-61 69-62 24-1 34 11 52 11 20 0 31-15 52-10 37 9 50 38 45 73-5 38-31 57-68 55-28-1-42-13-66-10-30 4-51 12-70-7-14-13-15-28-14-50Z" stroke="#fff" strokeOpacity=".82" strokeWidth="1.2" />
              <path d="M52 59c12-22 34-32 60-32" stroke="#fff" strokeOpacity=".62" strokeWidth="2" strokeLinecap="round" />
              <path d="M205 127c13-6 22-18 26-32" stroke="#FEF0F0" strokeOpacity=".82" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <div className="landing-art__caption"><span>{home.artCaption}</span><span className="font-hand">{home.handNote}</span></div>
        </Reveal>
      </section>

      <section className="landing-bottom" aria-label="Y-Paper details">
        <span>{home.bottomNote}</span>
        <span className="landing-bottom__divider" aria-hidden="true" />
        <span>{home.rightsNote}</span>
      </section>
      <footer className="landing-footer">
        <Logo className="w-24" />
        <nav aria-label="Legal links" className="flex items-center gap-4">{footer.links.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}</nav>
      </footer>
    </main>
  );
}
