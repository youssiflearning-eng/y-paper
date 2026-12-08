import Link from "next/link";
import { home, header, site } from "@/content";
import { Logo } from "@/components/ui/Logo";
import { SignInButton } from "@/components/auth/SignInButton";
import { Reveal } from "@/components/ui/Reveal";

export function HomeContent() {
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-blush-border bg-white/95 backdrop-blur-sm">
        <div className="wrap flex min-h-16 items-center justify-between gap-4">
          <Link href="/" aria-label={`${site.name} home`} className="rounded-md"><Logo /></Link>
          <nav aria-label="Main navigation" className="hidden md:block">
            <ul className="flex items-center gap-7 text-sm font-medium text-burgundy/70">
              {header.nav.map((item) => <li key={item.href}><a className="transition-colors hover:text-burgundy" href={item.href}>{item.label}</a></li>)}
            </ul>
          </nav>
          <div className="flex items-center gap-2">
            <SignInButton />
            <Link href={header.appLink.href} className="btn btn-secondary btn-sm hidden sm:inline-flex">{header.appLink.label}<ArrowIcon /></Link>
          </div>
        </div>
      </header>

      <main>
        <section className="wrap grid min-h-[640px] items-center gap-12 py-16 lg:grid-cols-[1.06fr_.94fr] lg:py-24">
          <Reveal className="max-w-2xl">
            <p className="eyebrow">{home.eyebrow}</p>
            <h1 className="mt-7 text-[clamp(3.5rem,8vw,6.7rem)] font-semibold leading-[.94] tracking-[-.065em] text-burgundy">
              {home.titleLead}<br /><span className="relative inline-block">{home.titleMark}<span className="absolute -bottom-1 left-0 h-3 w-full rounded-full bg-highlight" aria-hidden="true" /></span>
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-8 text-burgundy/70">{home.intro}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={header.appLink.href} className="btn btn-primary">{home.primaryCta}<ArrowIcon /></Link>
              <a href="#approach" className="btn btn-secondary">{home.secondaryCta}</a>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm text-burgundy/70"><CheckIcon />{home.trustLine}</p>
          </Reveal>

          <Reveal delay={120} className="relative mx-auto w-full max-w-[34rem]">
            <div className="absolute -top-6 right-2 h-24 w-24 rounded-full border border-blush-border" aria-hidden="true" />
            <div className="relative overflow-hidden rounded-[28px] border border-blush-border bg-blush p-5 sm:p-7">
              <div className="flex items-center justify-between gap-4 border-b border-blush-border pb-4">
                <span className="text-xs font-semibold tracking-[.12em] text-burgundy/70">{home.artIndex}</span>
                <span className="font-hand text-xl text-burgundy">Y-Paper</span>
              </div>
              <h2 className="mt-6 max-w-sm text-3xl font-semibold leading-tight tracking-[-.04em]">{home.artTitle}</h2>
              <p className="mt-2 max-w-sm text-sm leading-6 text-burgundy/70">{home.artNote}</p>
              <ol className="mt-8 space-y-3">
                {home.artSteps.map((step) => <li key={step.number} className="flex items-center gap-4 rounded-2xl border border-blush-border bg-white p-4">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-burgundy text-xs font-semibold text-white">{step.number}</span>
                  <span className="min-w-0 flex-1"><span className="block font-semibold">{step.title}</span><span className="mt-0.5 block text-sm text-burgundy/70">{step.detail}</span></span>
                  <span aria-hidden="true" className="text-xl text-burgundy/50">↗</span>
                </li>)}
              </ol>
              <div className="mt-6 flex items-center justify-between border-t border-blush-border pt-4 text-xs text-burgundy/70"><span>{site.tagline}</span><span aria-hidden="true">01 — 03</span></div>
            </div>
            <span className="absolute -bottom-5 -left-3 rotate-[-5deg] rounded-md bg-white px-3 py-1 font-hand text-2xl text-burgundy">one step at a time</span>
          </Reveal>
        </section>

        <Reveal><section id="approach" className="border-y border-blush-border bg-blush py-20 sm:py-24">
          <div className="wrap">
            <div className="max-w-2xl">
              <p className="eyebrow">{home.approachEyebrow}</p>
              <h2 className="section-title mt-4">{home.approachTitle}</h2>
              <p className="mt-4 max-w-xl leading-7 text-burgundy/70">{home.approachIntro}</p>
            </div>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {home.features.map((feature) => <article key={feature.number} className="group rounded-2xl border border-blush-border bg-white p-6 transition-colors hover:bg-white/70 sm:p-7">
                <span className="font-hand text-3xl text-burgundy/70">{feature.number}</span>
                <h3 className="mt-5 text-xl font-semibold tracking-[-.02em]">{feature.title}</h3>
                <p className="mt-3 text-sm leading-6 text-burgundy/70">{feature.body}</p>
              </article>)}
            </div>
          </div>
        </section></Reveal>

        <Reveal><section id="subjects" className="wrap py-20 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="eyebrow">{home.subjectsEyebrow}</p>
              <h2 className="section-title mt-4">{home.subjectsTitle}</h2>
              <p className="mt-4 leading-7 text-burgundy/70">{home.subjectsIntro}</p>
            </div>
            <Link href={header.appLink.href} className="link-quiet">Open all subjects <span aria-hidden="true">↗</span></Link>
          </div>
          <ul className="mt-9 grid gap-4 md:grid-cols-3">
            {home.subjects.map((subject, index) => <li key={subject.id}>
              <Link href={`/app?view=topics&subject=${subject.id}`} className="group flex min-h-48 flex-col justify-between rounded-2xl border border-blush-border bg-white p-6 transition-colors hover:bg-blush sm:p-7">
                <span className="flex items-start justify-between"><span className="flex size-12 items-center justify-center rounded-full bg-highlight text-lg font-semibold">{subject.mark}</span><span className="text-sm text-burgundy/60">{subject.code}</span></span>
                <span className="mt-8 flex items-end justify-between gap-4"><span className="text-xl font-semibold tracking-[-.02em]">{subject.name}</span><span className="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span></span>
              </Link>
            </li>)}
          </ul>
          <p className="mt-7 text-sm text-burgundy/70">{home.boardLabel} {home.boards.map((board, index) => <span key={board}><strong className="font-medium text-burgundy">{board}</strong>{index < home.boards.length - 1 ? " · " : ""}</span>)}</p>
        </section></Reveal>

        <Reveal><section id="personalise" className="border-y border-blush-border bg-blush py-20 sm:py-24">
          <div className="wrap grid items-center gap-10 lg:grid-cols-[1fr_.9fr]">
            <div className="max-w-2xl">
              <p className="eyebrow">{home.setupEyebrow}</p>
              <h2 className="section-title mt-4">{home.setupTitle}</h2>
              <p className="mt-4 max-w-xl leading-7 text-burgundy/70">{home.setupIntro}</p>
              <Link href={header.appLink.href} className="btn btn-primary mt-7">{home.setupCta}<ArrowIcon /></Link>
            </div>
            <div className="rounded-[24px] border border-blush-border bg-white p-5 sm:p-7" aria-label="Personal study desk settings preview">
              <div className="flex items-center justify-between border-b border-blush-border pb-4"><span className="text-xs font-semibold uppercase tracking-[.12em] text-burgundy/60">Your setup</span><span className="chip">3 subjects</span></div>
              <ul className="mt-2 divide-y divide-blush-border">
                {home.setupBenefits.map((benefit, index) => <li key={benefit.label} className="flex items-center gap-4 py-4"><span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-highlight font-semibold">0{index + 1}</span><span><strong className="block text-sm">{benefit.label}</strong><span className="mt-1 block text-xs leading-5 text-burgundy/65">{benefit.detail}</span></span></li>)}
              </ul>
              <p className="mt-2 border-t border-blush-border pt-4 text-xs text-burgundy/60">Your preferences save to your private account.</p>
            </div>
          </div>
        </section></Reveal>

        <Reveal><section id="sync" className="bg-burgundy py-16 text-white sm:py-20">
          <div className="wrap grid items-center gap-8 md:grid-cols-[1fr_auto]">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-blush">{home.syncEyebrow}</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">{home.syncTitle}</h2>
              <p className="mt-4 max-w-xl text-sm leading-7 text-blush/90">{home.syncBody}</p>
            </div>
            <Link href={header.appLink.href} className="btn btn-on-dark w-fit">{home.syncCta}<ArrowIcon /></Link>
          </div>
        </section></Reveal>
      </main>

      <footer className="border-t border-blush-border bg-white">
        <div className="wrap flex flex-col gap-6 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4"><Logo className="w-16" /><span className="text-sm text-burgundy/70">{home.footerNote}</span></div>
          <div className="flex items-center gap-5 text-sm text-burgundy/70"><Link href="/privacy" className="hover:text-burgundy">Privacy</Link><Link href="/terms" className="hover:text-burgundy">Terms</Link><span>{site.copyright}</span></div>
        </div>
      </footer>
    </>
  );
}

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none"><path d="M4 10h11M10 4l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function CheckIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4 shrink-0" fill="none"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
