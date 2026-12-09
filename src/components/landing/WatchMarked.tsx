"use client";

import { useReducedMotion, useScrollProgress, useWide } from "@/lib/hooks";
import { FULL_RESULT } from "../sample";
import { RailHeader, RailRow } from "../rail";

const QUESTIONS = [
  { n: 1, text: "State two properties of metals", lines: ["conduct electricity", "high melting point"], marks: 2 },
  { n: 2, text: "How are copper sulfate crystals made?", lines: ["heat it, then cool", "filter and dry"], marks: 3 },
  { n: 3, text: "Calculate the Mr of CaCO₃", lines: ["40 + 12 + 48", "= 100"], marks: 2 },
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));

function MarkedPage({ p, still }: { p: number; still?: boolean }) {
  return (
    <div className="watch__sheet">
      {QUESTIONS.map((q, qi) => (
        <div className="watch__q" key={q.n}>
          <p className="watch__prompt">
            Question {q.n} ({q.marks} marks)
          </p>
          <p className="watch__text">{q.text}</p>
          <div className="watch__answer">
            {q.lines.map((line, li) => {
              const idx = qi * 2 + li;
              const progress = still ? 1 : clamp((p - 0.02 - idx * 0.035) / 0.1);
              return (
                <span
                  key={line}
                  className="watch__ink hand"
                  style={{ clipPath: `inset(-20% ${Math.round((1 - progress) * 100)}% -20% 0)` }}
                >
                  {line}
                </span>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function WatchMarked() {
  const [ref, progress] = useScrollProgress<HTMLDivElement>();
  const wide = useWide(900);
  const reduced = useReducedMotion();
  const pinned = wide && !reduced;
  const p = pinned ? progress : 1;

  const visibleRows = FULL_RESULT.rows.filter((_, i) => p >= 0.42 + i * 0.055).length;
  const total = Math.round(6 * clamp((p - 0.42) / 0.2));
  const scan = clamp((p - 0.28) / 0.22);
  const openSecond = p >= 0.72;

  return (
    <section id="marked" className={`watch ${pinned ? "is-pinned" : ""}`} ref={ref}>
      <div className="shell watch__headwrap">
        <div className="watch__head">
            <p className="ink-label">watch a page get marked</p>
            <h2 className="section-title">Your writing stays yours. The marks sit beside it.</h2>
            <p className="watch__lede">
              Scroll and the page marks itself: the answers write, the rail fills beside it, then one row opens to
              say what the last two marks cost. Nothing is ever drawn on the paper.
            </p>

            <div className="scan-card" aria-hidden={!pinned}>
              <div className="scan-card__line">
                <span style={{ width: `${scan * 100}%` }} />
              </div>
              <p className="scan-card__label">
                {scan >= 1 ? (
                  <>
                    <span className="hand scan-card__done">6 / 11</span>
                    <span>3 questions lost marks · 1 differs from the scheme</span>
                  </>
                ) : scan > 0 ? (
                  <>
                    <span className="hand">Reading your writing…</span>
                    <span>Checking each answer, one line at a time.</span>
                  </>
                ) : (
                  <>
                    <span className="hand">Nothing marked yet</span>
                    <span>Scroll to mark this page.</span>
                  </>
                )}
              </p>
            </div>
        </div>
      </div>

      <div className="watch__pin">
        <div className="shell">
          <div className="watch__stage">
            <div className="watch__paper">
              <MarkedPage p={p} still={!pinned} />
            </div>

            <div className="watch__rail">
              <div className="watch__rail-head">
                <RailHeader result={{ ...FULL_RESULT, total }} />
              </div>
              <div className="watch__rows">
                {FULL_RESULT.rows.map((row, i) => (
                  <div
                    key={row.number}
                    className="watch__row"
                    style={{
                      opacity: i < visibleRows ? 1 : 0,
                      transform: i < visibleRows ? "none" : "translateX(24px)",
                      transition: "opacity 320ms cubic-bezier(.22,1,.36,1), transform 320ms cubic-bezier(.22,1,.36,1)",
                      transitionDelay: `${(i - (visibleRows - 1)) * 60}ms`,
                    }}
                  >
                    <RailRow row={row} open={row.number === 2 && openSecond} interactive={false} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
