"use client";

import { useState } from "react";
import type { MarkResult, MarkRow } from "@/lib/marking";
import { scoreWord, stateColor } from "@/lib/marking";
import { Chevron, Cross, Dash, NotEqual, Tick, Warn } from "./icons";

function StateIcon({ state }: { state: MarkRow["state"] }) {
  if (state === "full") return <Tick />;
  if (state === "lost") return <Warn />;
  if (state === "zero")
    return (
      <span style={{ color: "var(--red)" }}>
        <Cross />
      </span>
    );
  if (state === "differs") return <NotEqual />;
  return <Dash />;
}

export function RailRow({
  row,
  open,
  onToggle,
  interactive = true,
}: {
  row: MarkRow;
  open: boolean;
  onToggle?: () => void;
  interactive?: boolean;
}) {
  const color = stateColor(row.state);
  const unmarked = row.state === "unmarked";
  const lostMarks = row.marks - row.awarded;

  const head = (
    <>
      <span className="rail-row__bar" style={{ background: unmarked ? "var(--indigo-60)" : color }} aria-hidden />
      <span className="rail-row__num">{row.number}</span>
      <span className="rail-row__mid">
        <span className="rail-row__title">{row.title}</span>
        <span className="rail-row__state">
          <span style={{ color: unmarked ? "var(--indigo-60)" : color, display: "inline-flex" }}>
            <StateIcon state={row.state} />
          </span>
          <span>{scoreWord(row)}</span>
          {!unmarked && !row.options && (
            <span className="rail-row__squares" aria-hidden>
              {Array.from({ length: row.marks }).map((_, i) => (
                <span
                  key={i}
                  className={`rail-row__square ${i < row.awarded ? "is-filled" : ""}`}
                  style={{ borderColor: color, background: i < row.awarded ? color : "transparent" }}
                />
              ))}
            </span>
          )}
        </span>
      </span>
      <span
        className={`rail-row__score ${row.state === "zero" && !unmarked ? "rail-row__score--chip" : ""}`}
        style={row.state === "zero" && !unmarked ? undefined : { color: unmarked ? "var(--indigo-60)" : color }}
      >
        {unmarked ? `–/${row.marks}` : `${row.awarded}/${row.marks}`}
      </span>
      {interactive && !unmarked ? (
        <span className="rail-row__chevron" aria-hidden>
          <Chevron open={open} />
        </span>
      ) : (
        <span className="rail-row__chevron" aria-hidden />
      )}
    </>
  );

  return (
    <div className={`rail-row ${open ? "rail-row--open" : ""} ${unmarked ? "rail-row--unmarked" : ""}`}>
      {interactive && !unmarked ? (
        <button type="button" className="rail-row__head" aria-expanded={open} onClick={onToggle}>
          {head}
        </button>
      ) : (
        <div className="rail-row__head">{head}</div>
      )}

      {open && row.state !== "unmarked" && (
        <div className="rail-row__body">
          {row.state === "differs" ? (
            <>
              <div className="rail-label">Your answer</div>
              <div className="rail-answer hand">{row.yourAnswer}</div>
              <div className="rail-label">Mark scheme says</div>
              <div className="rail-line">{row.schemeSays}</div>
              <div className="rail-label">Why it was not credited</div>
              <div className="rail-line">{row.why}</div>
              <div className="rail-label">Not sure?</div>
              <div className="rail-line">
                Keep this question number for your teacher: Q{row.number}.
              </div>
            </>
          ) : (
            <>
              <div className="rail-label">Marks</div>
              <ul className="rail-points">
                {row.points.map((p, i) => (
                  <li key={i} className={p.awarded ? "is-won" : "is-lost"}>
                    <span className="rail-points__icon">{p.awarded ? <Tick /> : <Cross />}</span>
                    <span>
                      <span className="rail-points__mark">(1)</span> {p.text}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="rail-label">{row.state === "full" ? "What you did well" : "What cost you"}</div>
              <p className="rail-line">{row.costYou}</p>
              <div className="rail-label">Model answer</div>
              <p className="rail-line">{row.model}</p>
              <div className="rail-label">Tip</div>
              <p className="rail-line">{row.tip}</p>
            </>
          )}
          {row.state === "lost" && (
            <p className="rail-lost-note">
              {lostMarks} {lostMarks === 1 ? "mark" : "marks"} lost on this question.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function RailHeader({
  result,
  onlyLost,
  onToggleOnlyLost,
  showSwitch,
  displayTotal,
}: {
  result: MarkResult;
  onlyLost?: boolean;
  onToggleOnlyLost?: () => void;
  showSwitch?: boolean;
  displayTotal?: number;
}) {
  const unmarked = result.rows.every((r) => r.state === "unmarked");
  const sentence = unmarked
    ? "Not marked yet"
    : `${result.lostCount} ${result.lostCount === 1 ? "question lost a mark" : "questions lost marks"}` +
      (result.differsCount ? ` · ${result.differsCount} differs from the scheme` : "");

  return (
    <div className="rail-head">
      <div className="rail-head__top">
        <span className="rail-head__title hand">Your corrections</span>
        <span className={`rail-head__total hand ${unmarked ? "is-empty" : ""}`}>
          {unmarked ? `– / ${result.available}` : `${displayTotal ?? result.total} / ${result.available}`}
        </span>
      </div>
      {!unmarked && (
        <p className="rail-head__source">
          {result.usedScheme
            ? "Marked against this paper’s own mark scheme"
            : "Marked on examiner judgement — no mark scheme could be read"}
        </p>
      )}
      <div className="rail-head__segments" aria-hidden>
        {result.rows.map((r) => (
          <span
            key={r.number}
            className="rail-head__segment"
            style={{
              background:
                r.state === "unmarked" ? "var(--wash-12)" : r.state === "differs" ? "var(--indigo)" : stateColor(r.state),
            }}
          />
        ))}
      </div>
      <div className="rail-head__meta">
        <span>{sentence}</span>
        {showSwitch && !unmarked && (
          <label className="rail-switch">
            <span>Only lost marks</span>
            <input type="checkbox" checked={!!onlyLost} onChange={onToggleOnlyLost} />
            <span className="rail-switch__box" aria-hidden>
              {onlyLost ? <Tick size={11} /> : null}
            </span>
          </label>
        )}
      </div>
    </div>
  );
}

export function useOpenRows(initial: number[] = []) {
  const [open, setOpen] = useState<number[]>(initial);
  const toggle = (n: number) => setOpen((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));
  return { open, toggle, setOpen };
}
