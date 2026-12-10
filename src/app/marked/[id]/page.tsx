"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { RequireUser, Splash } from "@/components/AppShell";
import { InkCanvas } from "@/components/InkCanvas";
import { PaperPage } from "@/components/PaperPage";
import { Logo } from "@/components/Logo";
import { RailHeader, RailRow } from "@/components/rail";
import { findPaperBySlug } from "@/lib/catalogue";
import { answerHeight, questionsForPage } from "@/lib/questions";
import { paperFiles } from "@/lib/paperLinks";
import { useStore } from "@/lib/store";

function MarkedInner() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const search = useSearchParams();
  const counted = search.get("counted");
  const { creditsLeft, unlimited, marked, ink, setContinue } = useStore();
  const rawId = decodeURIComponent(String(params.id));
  const page = Number(rawId.split("-").pop());
  const slug = rawId.split("-").slice(0, -1).join("-");
  const paper = findPaperBySlug(slug);
  const record = useMemo(
    () => (paper ? marked.find((m) => m.paperId === paper.id && m.page === page) : undefined),
    [marked, paper, page],
  );

  const [onlyLost, setOnlyLost] = useState(false);
  const fresh = !!record && Date.now() - record.createdAt < 15_000;
  const [shownTotal, setShownTotal] = useState(0);
  const [open, setOpen] = useState<number[]>([]);
  const [tooNarrow, setTooNarrow] = useState(false);

  useEffect(() => {
    if (paper) setContinue({ paperId: paper.id, page });
  }, [paper, page, setContinue]);

  // the score counts up as the corrections arrive, so the number is earned rather
  // than just printed
  useEffect(() => {
    if (!record) return;
    const total = record.result.total;
    if (!fresh) {
      setShownTotal(total);
      return;
    }
    const began = performance.now();
    const span = 720;
    let frame = 0;
    const tick = (now: number) => {
      const done = Math.min(1, (now - began) / span);
      const eased = 1 - Math.pow(1 - done, 3);
      setShownTotal(Math.round(total * eased));
      if (done < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [record, fresh]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 900px)");
    const sync = () => setTooNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  if (!paper || !record) {
    return (
      <div style={{ padding: "64px 24px", maxWidth: 520, margin: "0 auto", textAlign: "center" }}>
        <Logo height={34} />
        <h1 className="page-title" style={{ marginTop: 24 }}>
          This marked page is not here
        </h1>
        <p className="muted" style={{ marginTop: 8, fontSize: 14 }}>
          Marks live in this browser. Mark a page and it will open here, with the rail beside it.
        </p>
        <Link href="/papers" className="btn btn-solid" style={{ marginTop: 20 }}>
          Choose a paper
        </Link>
      </div>
    );
  }

  const result = record.result;
  const questions = questionsForPage(paper, page);
  const strokes = ink[`${paper.id}:${page}`] ?? [];
  const nextPage = Math.min(paper.pages, page + 1);
  const nextRecord = marked.find((m) => m.paperId === paper.id && m.page === nextPage);
  const nextHref = nextRecord ? `/marked/${slug}-${nextPage}` : `/paper/${slug}?page=${nextPage}`;
  const markedAt = new Date(record.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  const visibleRows = onlyLost
    ? result.rows.filter((r) => r.state !== "full")
    : result.rows;

  const toggle = (n: number) => setOpen((prev) => (prev.includes(n) ? prev.filter((x) => x !== n) : [...prev, n]));
  const allOpen = open.length === result.rows.length;

  return (
    <div className={`mark-page ${fresh ? "is-fresh" : ""}`}>
      <header className="ws-bar">
        <Link href="/dashboard" className="ws-bar__logo" aria-label="Dashboard">
          <Logo height={26} />
        </Link>
        <span className="ws-bar__name only-desktop">
          {paper.subjectName} {paper.code} · {paper.sessionLabel}
        </span>
        <span className="ws-bar__name only-phone">
          {paper.code} · page {page}
        </span>
        <span className="ws-bar__meta only-desktop">
          Page {page} of {paper.pages} · marked {markedAt}
        </span>
        {counted === "owner" && <span className="mark-note">Owner account · no credit taken</span>}
        {counted === "unverified" && <span className="mark-note">Not counted · this browser could not be verified</span>}
        <div className="ws-bar__right">
          <span key={creditsLeft} className="credit-pill rim-surface" style={{ borderRadius: 999 }}>
            <span className="dots dots--sm" aria-hidden>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`dot ${n <= creditsLeft ? "is-filled" : ""}`} />
              ))}
            </span>
            <span className="credit-pill__text only-desktop">
              {unlimited ? "Unlimited · owner" : `${creditsLeft} of 5 left today`}
            </span>
            <span className="credit-pill__text only-phone">{unlimited ? "Unlimited" : `${creditsLeft} of 5`}</span>
          </span>
          <button type="button" className="btn btn-solid" onClick={() => router.push(nextHref)}>
            Next page
          </button>
        </div>
      </header>

      <div className="mp-body">
        <nav className="ws-pages" aria-label="Pages">
          {Array.from({ length: paper.pages }).map((_, i) => {
            const n = i + 1;
            const m = marked.find((r) => r.paperId === paper.id && r.page === n);
            const ratio = m ? m.result.total / Math.max(1, m.result.available) : null;
            return (
              <Link
                key={n}
                href={m ? `/marked/${slug}-${n}` : `/paper/${slug}?page=${n}`}
                className={`thumb ${page === n ? "is-active" : ""}`}
                aria-label={`Page ${n}`}
              >
                {n}
                <span className="thumb__lines" aria-hidden />
                {m && (
                  <span className={`thumb__chip ${ratio !== null && ratio < 0.5 ? "is-red" : ""}`}>
                    {m.result.total}/{m.result.available}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mp-paper-wrap">
          <div className="mp-paper">
            {paperFiles(paper) ? (
              <div className="ws-realpage">
                <PaperPage paper={paper} page={page} label={`${paper.code} page ${page}`} />
              </div>
            ) : (
            <div className="ws-paper__inner">
              <div className="ws-paper__head">
                <span>
                  {paper.subjectName} {paper.code} · {paper.sessionLabel}
                </span>
                <span>
                  Page {page} of {paper.pages}
                </span>
              </div>
              {questions.map((q, i) => (
                <div className="ws-q" key={`${q.id}-${i}`}>
                  <p className="ws-q__prompt">
                    Question {q.number} ({q.marks} {q.marks === 1 ? "mark" : "marks"})
                  </p>
                  <p className="ws-q__text">{q.prompt}</p>
                  {q.options && (
                    <ul className="ws-q__options">
                      {q.options.map((o) => (
                        <li key={o}>{o}</li>
                      ))}
                    </ul>
                  )}
                  <div className="ws-q__answer" data-q-answer={i} style={{ height: answerHeight(q) }} />
                </div>
              ))}
            </div>
            )}
            <InkCanvas strokes={strokes} onChange={() => {}} tool="pen" disabled />
          </div>
        </div>

        <aside className="mp-rail" aria-label="Your corrections">
          <div className="ws-rail__head">
            <RailHeader
              result={result}
              onlyLost={onlyLost}
              onToggleOnlyLost={() => setOnlyLost((v) => !v)}
              showSwitch
              displayTotal={shownTotal}
            />
            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 4 }}>
              <button
                type="button"
                className="btn-quiet"
                style={{ fontSize: 10.5, padding: "2px 4px" }}
                onClick={() => setOpen(allOpen ? [] : result.rows.map((r) => r.number))}
              >
                {allOpen ? "Close all" : "Open all"}
              </button>
            </div>
          </div>
          <div className="mp-rail__rows thin-scroll">
            {visibleRows.map((row, i) => (
              <div
                key={row.number}
                className="mp-row"
                style={{ animationDelay: `${i * 80}ms`, opacity: onlyLost && row.state === "full" ? 0 : 1 }}
              >
                <RailRow row={row} open={open.includes(row.number)} onToggle={() => toggle(row.number)} />
              </div>
            ))}
          </div>
        </aside>
      </div>

      <div className="mp-phone-bar">
        <div>
          <p className="hand">
            {result.total} / {result.available}
          </p>
          <p className="mp-phone-bar__meta">
            {result.lostCount} {result.lostCount === 1 ? "question" : "questions"} lost marks
          </p>
        </div>
        <button type="button" className="btn btn-solid" onClick={() => router.push(nextHref)}>
          Next page
        </button>
      </div>
    </div>
  );
}

export default function MarkedPage() {
  return (
    <RequireUser>
      <Suspense fallback={<Splash />}>
        <MarkedInner />
      </Suspense>
    </RequireUser>
  );
}
