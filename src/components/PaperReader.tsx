"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/components/Logo";
import { paperSubtitle, paperSlug, type Paper } from "@/lib/catalogue";
import { paperFiles } from "@/lib/paperLinks";

type Mode = "qp" | "ms";

/**
 * The paper, inside the app.
 *
 * The file is streamed through /api/paper-file, so the browser shows it on our
 * own address rather than in a tab on someone else's site. PMT keeps hosting
 * the file and keeps the copyright; the link out is there for anyone who wants
 * it, and for the day the stream fails.
 */
export function PaperReader({ paper }: { paper: Paper }) {
  const files = paperFiles(paper);
  const [mode, setMode] = useState<Mode>("qp");
  const [loaded, setLoaded] = useState(false);

  if (!files) {
    return (
      <div className="reader">
        <ReaderBar paper={paper} />
        <div className="reader__empty">
          <p className="reader__empty-title">This paper is not linked to a file yet.</p>
          <p className="small muted">
            The catalogue only lists papers whose question paper can be opened. If you expected this one, the list was
            built without a network: run <code>npm run pmt</code> to read it again from Physics &amp; Maths Tutor.
          </p>
          <Link href={`/paper/${paperSlug(paper)}`} className="btn btn-solid">
            Write on it instead
          </Link>
        </div>
      </div>
    );
  }

  const hasMs = Boolean(files.ms);
  const active: Mode = mode === "ms" && !hasMs ? "qp" : mode;
  const external = active === "ms" ? files.ms! : files.qp;

  return (
    <div className="reader">
      <ReaderBar paper={paper}>
        <div className="reader__tabs" role="tablist" aria-label="Which file">
          <button
            type="button"
            role="tab"
            aria-selected={active === "qp"}
            className={`reader__tab ${active === "qp" ? "is-on" : ""}`}
            onClick={() => {
              setMode("qp");
              setLoaded(false);
            }}
          >
            Question paper
          </button>
          {hasMs && (
            <button
              type="button"
              role="tab"
              aria-selected={active === "ms"}
              className={`reader__tab ${active === "ms" ? "is-on" : ""}`}
              onClick={() => {
                setMode("ms");
                setLoaded(false);
              }}
            >
              Mark scheme
            </button>
          )}
        </div>
      </ReaderBar>

      <div className="reader__stage">
        {!loaded && (
          <div className="reader__loading" aria-hidden>
            <span className="reader__spinner" />
            <span className="hand">unrolling the paper…</span>
          </div>
        )}
        <iframe
          key={active}
          className="reader__frame"
          title={`${paper.code} ${active === "ms" ? "mark scheme" : "question paper"} — ${paper.sessionLabel}`}
          src={`/api/paper-file/${paperSlug(paper)}?type=${active}`}
          onLoad={() => setLoaded(true)}
        />
      </div>

      <footer className="reader__foot">
        <p className="reader__credit">
          {paperSubtitle(paper)}. Question paper and mark scheme are hosted by{" "}
          <a href="https://www.physicsandmathstutor.com" target="_blank" rel="noopener noreferrer">
            Physics &amp; Maths Tutor
          </a>
          . Copyright remains with PMT and Cambridge International. Shown here for your own study; see{" "}
          <Link href="/terms">terms</Link>.
        </p>
        <a className="reader__out" href={external} target="_blank" rel="noopener noreferrer">
          Open on PMT ↗
        </a>
      </footer>
    </div>
  );
}

function ReaderBar({ paper, children }: { paper: Paper; children?: React.ReactNode }) {
  return (
    <header className="reader__bar">
      <Link href="/papers" className="reader__back" aria-label="Back to the papers">
        ←
      </Link>
      <Link href="/dashboard" className="reader__logo" aria-label="Dashboard">
        <Logo height={24} />
      </Link>
      <span className="reader__title">
        <b>{paper.code}</b>
        <span className="only-desktop"> · Paper {paper.paper} · {paper.sessionLabel}</span>
      </span>
      {children}
      <Link href={`/paper/${paperSlug(paper)}`} className="btn btn-solid btn-sm reader__write">
        Write &amp; mark
      </Link>
    </header>
  );
}
