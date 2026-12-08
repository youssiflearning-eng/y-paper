import Link from "next/link";
import { dashboardTour, hero } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";
import { PenMark } from "@/components/ui/PenMark";
import { ProgressRing } from "@/components/dashboard/ProgressRing";

function MiniDashboard() {
  const p = hero.preview;

  return (
    <div className="sheet sheet--plain overflow-hidden">
      <div className="grid grid-cols-[92px_1fr] sm:grid-cols-[136px_1fr]">
        <div className="border-r border-blush-border p-2.5 sm:p-3">
          <span className="font-hand text-xl leading-none font-bold">
            y-Paper
          </span>
          <ul className="mt-3 space-y-1">
            {p.sidebar.map((label, i) => (
              <li key={label}>
                <span
                  className={`block rounded-lg px-2 py-1.5 text-[12px] sm:text-[13px] ${
                    i === 0
                      ? "bg-highlight font-medium text-burgundy"
                      : "text-burgundy/70"
                  }`}
                >
                  {label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blush-border px-2 py-0.5 text-[11px] font-medium">
              <span
                className="h-1.5 w-1.5 rounded-full bg-burgundy"
                aria-hidden="true"
              />
              {p.badge}
            </span>
            <span className="text-[11px] text-burgundy/70">{p.date}</span>
          </div>

          <div className="mt-3 rounded-[10px] border border-blush-border bg-blush p-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-burgundy/70">
              <span>{p.continueLabel}</span>
              <span className="tabular-nums">68%</span>
            </div>
            <p className="mt-1 truncate text-[13px] font-semibold">
              {p.continueDetail}
            </p>
            <div
              className="mt-2 h-1.5 overflow-hidden rounded-full border border-blush-border bg-white"
              role="progressbar"
              aria-valuenow={68}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={p.continueLabel}
            >
              <div
                className="h-full rounded-full bg-burgundy"
                style={{ width: "68%" }}
              />
            </div>
          </div>

          <div className="mt-4 flex items-start justify-between gap-2 px-1">
            {dashboardTour.rings.map((ring) => (
              <ProgressRing
                key={ring.subject}
                value={ring.value}
                label={ring.subject}
                size={54}
                strokeWidth={11}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section className="bg-white pt-10 pb-14 md:pt-16 md:pb-24">
      <div className="wrap grid items-center gap-12 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div>
          <h1 className="display">
            {hero.headlineLead}
            <MarkHighlight>{hero.headlineMarked}</MarkHighlight>
          </h1>
          <p className="lead mt-6">{hero.sub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={hero.primaryCta.href} className="btn btn-primary">
              {hero.primaryCta.label}
            </Link>
            <Link href={hero.secondaryCta.href} className="btn btn-secondary">
              {hero.secondaryCta.label}
            </Link>
          </div>
        </div>

        <div className="min-w-0">
          <div className="sheet sheet--plain sheet--blush p-2.5 sm:p-3">
            <MiniDashboard />
          </div>
          <div className="mt-4 flex items-start justify-end gap-3">
            <PenMark
              variant="arrow"
              className="mt-1 h-11 w-12 shrink-0"
              label={hero.noteArrowLabel}
            />
            <p className="max-w-56 rotate-[-1.5deg] text-right font-hand text-2xl leading-tight">
              {hero.note}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
