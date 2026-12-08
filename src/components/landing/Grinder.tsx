"use client";

import { useEffect, useRef, useState } from "react";
import { grinder } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";
import { prefersReducedMotion, useInView } from "@/components/ui/useInView";

const LINE_WIDTHS = ["92%", "78%", "96%", "64%", "88%", "71%"];

function GrindCounter() {
  const counter = grinder.counter;
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.6 });
  const [value, setValue] = useState<number>(counter.number);
  const started = useRef(false);

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;

    if (prefersReducedMotion()) {
      setValue(counter.number);
      return;
    }

    const target = counter.number;
    const duration = 1500;
    const start = performance.now();
    setValue(0);

    let raf = requestAnimationFrame(function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    });

    return () => cancelAnimationFrame(raf);
  }, [inView, counter.number]);

  return (
    <div
      ref={ref}
      className="mx-auto mt-12 flex max-w-xl flex-wrap items-start justify-center gap-x-12 gap-y-8 text-center"
    >
      <div>
        <p className="text-4xl leading-none font-semibold tabular-nums sm:text-5xl">
          {value.toLocaleString("en-GB")}
        </p>
        <p className="mt-2.5 text-sm text-burgundy/70">{counter.label}</p>
      </div>

      <div className="hidden h-14 w-px bg-blush-border sm:block" aria-hidden="true" />

      <div>
        <p className="text-xs font-medium text-burgundy/70">
          {counter.streakLabel}
        </p>
        <div className="mt-2 flex items-end gap-2" aria-hidden="true">
          {counter.streakDays.map((day, i) => (
            <span key={i} className="flex flex-col items-center gap-1">
              <span
                className={`h-3.5 w-3.5 rounded-full ${
                  i < counter.streakDone
                    ? "bg-burgundy"
                    : "border border-blush-border bg-white"
                }`}
              />
              <span className="text-[10px] leading-none text-burgundy/70">
                {day}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-2.5 text-sm font-medium">{counter.streakNote}</p>
      </div>
    </div>
  );
}

export function Grinder() {
  const { ref, inView } = useInView<HTMLDivElement>({ threshold: 0.25 });
  const { sheet, slotLabel, strips, stripsLabel, caption } = grinder;

  return (
    <section id="grinder" className="section bg-blush">
      <div className="wrap">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow justify-center">{grinder.eyebrow}</p>
          <h2 className="section-title mt-3">
            {grinder.headingLead}
            <MarkHighlight>{grinder.headingMarked}</MarkHighlight>
          </h2>
          <p className="lead mx-auto mt-4">{caption}</p>
        </div>

        <div
          ref={ref}
          className={`grinder mx-auto mt-10 max-w-xl${inView ? " is-grinding" : ""}`}
        >
          <div className="grinder__feed">
            <div className="grinder__sheet sheet py-4 pr-4 pl-12 sm:pl-14">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold">{sheet.title}</span>
                <span
                  className="h-2 w-16 rounded-full bg-burgundy/25"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-0.5 text-xs text-burgundy/70">{sheet.meta}</p>
              <div className="mt-4 space-y-3" aria-hidden="true">
                {LINE_WIDTHS.slice(0, sheet.lines).map((width, i) => (
                  <span
                    key={i}
                    className="block h-2 rounded-full"
                    style={{
                      width,
                      backgroundColor: "rgb(93 2 42 / 0.1)",
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="grinder__slot">
            <span className="sr-only">{slotLabel}</span>
          </div>

          <ul className="grinder__strips mt-3" aria-label={stripsLabel}>
            {strips.map((strip) => (
              <li
                key={strip.tag}
                className="grinder__strip sheet flex items-center justify-between gap-3 py-3 pr-4 pl-12 sm:pl-14"
              >
                <span className="chip">{strip.tag}</span>
                <span className="text-sm text-burgundy/70">{strip.detail}</span>
              </li>
            ))}
          </ul>
        </div>

        <GrindCounter />
      </div>
    </section>
  );
}
