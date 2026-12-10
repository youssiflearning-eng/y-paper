"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AppShell, RequireUser } from "@/components/AppShell";
import { PAPERS_BY_ID, paperSlug } from "@/lib/catalogue";
import { useStore } from "@/lib/store";

function greetingFor(now: Date) {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function kindOf(score: number, total: number) {
  if (score === total) return "green";
  if (score < total / 2) return "red";
  return "mint";
}

/** A ring that fills to the share it is given, once, when the page opens. */
function Ring({
  value,
  max,
  caption,
  big,
}: {
  value: number;
  max: number;
  caption: string;
  big: string;
}) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    const id = setTimeout(() => setShown(value), 120);
    return () => clearTimeout(id);
  }, [value]);

  const r = 30;
  const c = 2 * Math.PI * r;
  const share = max > 0 ? Math.max(0, Math.min(1, shown / max)) : 0;

  return (
    <div className="ring">
      <svg viewBox="0 0 72 72" aria-hidden>
        <circle className="ring__track" cx="36" cy="36" r={r} />
        <circle
          className="ring__fill"
          cx="36"
          cy="36"
          r={r}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
        />
      </svg>
      <span className="ring__value">{big}</span>
      <span className="ring__caption">{caption}</span>
    </div>
  );
}

function DashboardInner() {
  const { user, creditsLeft, unlimited, resetLabel, countdownLabel, continueReading, marked } = useStore();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const contPaper = continueReading ? PAPERS_BY_ID[continueReading.paperId] : undefined;
  const now = new Date();
  const recent = marked.slice(0, 5);

  const stats = useMemo(() => {
    const pages = marked.length;
    const total = marked.reduce((sum, m) => sum + m.result.total, 0);
    const available = marked.reduce((sum, m) => sum + m.result.available, 0);
    const lost = marked.reduce((sum, m) => sum + m.result.lostCount, 0);
    return {
      pages,
      average: available > 0 ? Math.round((total / available) * 100) : null,
      lost,
    };
  }, [marked]);

  const first = user?.name?.split(" ")[0] ?? "Youssif";

  return (
    <AppShell>
      <div className={`dash ${entered ? "is-in" : ""}`}>
        <header className="dash-hero">
          <div className="dash-hero__left">
            <p className="dash-hero__eyebrow">
              {now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}
            </p>
            <h1 className="dash-hero__greet ink-write is-written">
              {greetingFor(now)}, {first}
            </h1>
            <p className="dash-hero__sub">
              {stats.pages === 0
                ? "Nothing marked yet. Choose a paper, write your answers, and y-Paper's AI will mark the page against its own mark scheme."
                : `${stats.pages} ${stats.pages === 1 ? "page" : "pages"} marked so far${
                    stats.average !== null ? ` · ${stats.average}% of the marks available` : ""
                  }.`}
            </p>
            <div className="dash-hero__actions">
              <Link href="/papers" className="btn btn-solid">
                Choose a paper
              </Link>
              {contPaper && (
                <Link
                  href={`/paper/${paperSlug(contPaper)}?page=${continueReading?.page ?? 1}`}
                  className="btn btn-outline"
                >
                  Back to page {continueReading?.page}
                </Link>
              )}
            </div>
          </div>

          <div className="dash-hero__right">
            <span className="avatar avatar--lg" aria-hidden>
              {user?.name?.[0] ?? "Y"}
            </span>
            <div className="dash-hero__who">
              <span className="dash-hero__name">{user?.name ?? "Youssif"}</span>
              <span className="dash-hero__mail">{unlimited ? "Owner account · unlimited" : user?.email ?? ""}</span>
            </div>
          </div>
        </header>

        <section className="dash-stats" aria-label="Your numbers">
          <article className="dash-tile dash-tile--credits liquid">
            <Ring
              value={unlimited ? 5 : creditsLeft}
              max={5}
              caption={unlimited ? "unlimited" : "of 5 left"}
              big={unlimited ? "∞" : String(creditsLeft)}
            />
            <div className="dash-tile__body">
              <h2 className="dash-tile__title">Credits today</h2>
              <p className="dash-tile__line">
                {unlimited
                  ? "The owner account is never counted."
                  : `1 credit = 1 corrected page. Refilled at ${resetLabel}, in ${countdownLabel}.`}
              </p>
              <Link href="/credits" className="dash-link">
                How credits work
              </Link>
            </div>
          </article>

          <article className="dash-tile liquid">
            <div className="dash-tile__num">{stats.average === null ? "–" : `${stats.average}%`}</div>
            <div className="dash-tile__body">
              <h2 className="dash-tile__title">Average score</h2>
              <p className="dash-tile__line">
                {stats.pages === 0 ? "Your first marked page sets this." : `Across ${stats.pages} marked pages.`}
              </p>
            </div>
          </article>

          <article className="dash-tile liquid">
            <div className="dash-tile__num">{stats.lost}</div>
            <div className="dash-tile__body">
              <h2 className="dash-tile__title">Marks lost</h2>
              <p className="dash-tile__line">
                {stats.lost === 0 ? "Nothing lost yet — or nothing marked." : "Every one is spelled out on its page."}
              </p>
            </div>
          </article>
        </section>

        <div className="dash-split">
          <section className="dash-panel liquid dash-continue" aria-label="Continue">
            <div className="dash-panel__head">
              <h2 className="dash-panel__title">Where you left off</h2>
              {contPaper && (
                <span className="dash-chip">
                  {contPaper.subjectName} · {contPaper.code}
                </span>
              )}
            </div>

            {contPaper ? (
              <>
                <p className="dash-continue__name">{contPaper.sessionLabel}</p>
                <div className="dash-continue__pages" aria-hidden>
                  {Array.from({ length: Math.min(12, contPaper.pages) }).map((_, i) => {
                    const n = i + 1;
                    const done = marked.find((m) => m.paperId === contPaper.id && m.page === n);
                    return (
                      <span
                        key={n}
                        className={`dash-page-dot ${done ? "is-marked" : ""} ${
                          n === (continueReading?.page ?? 1) ? "is-here" : ""
                        }`}
                      />
                    );
                  })}
                  {contPaper.pages > 12 && <span className="dash-page-more">+{contPaper.pages - 12}</span>}
                </div>
                <p className="dash-continue__meta">
                  Page {continueReading?.page} of {contPaper.pages} · {contPaper.pages - marked.filter((m) => m.paperId === contPaper.id).length} left
                </p>
                <Link
                  href={`/paper/${paperSlug(contPaper)}?page=${continueReading?.page ?? 1}`}
                  className="btn btn-solid"
                >
                  Open page {continueReading?.page}
                </Link>
              </>
            ) : (
              <>
                <p className="dash-continue__name">No page open</p>
                <p className="dash-continue__meta">
                  Choose a paper and the page you were writing waits here, with your ink still on it.
                </p>
                <Link href="/papers" className="btn btn-solid">
                  Choose a paper
                </Link>
              </>
            )}
          </section>

          <section className="dash-panel liquid dash-recent" aria-label="Recent marked pages">
            <div className="dash-panel__head">
              <h2 className="dash-panel__title">Recent corrections</h2>
              {marked.length > 0 && (
                <Link href="/marked" className="dash-link">
                  All {marked.length}
                </Link>
              )}
            </div>

            {recent.length === 0 ? (
              <div className="dash-empty">
                <p className="hand">Nothing marked yet.</p>
                <p>Your first marked page will sit here with its score and what it cost you.</p>
              </div>
            ) : (
              <ul className="dash-rows">
                {recent.map((m) => {
                  const paper = PAPERS_BY_ID[m.paperId];
                  const kind = kindOf(m.result.total, m.result.available);
                  return (
                    <li key={m.id}>
                      <Link href={`/marked/${m.id}`} className="recent-row">
                        <span className="recent-row__left">
                          <span className="recent-row__name">
                            {paper?.code ?? m.paperId} · page {m.page}
                          </span>
                          <span className="recent-row__when">{formatWhen(m.createdAt)}</span>
                        </span>
                        <span className={`score-chip score-chip--${kind}`}>
                          {m.result.total}/{m.result.available}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <section className="dash-how" aria-label="How marking works">
          <div className="dash-how__step liquid">
            <span className="dash-how__n">1</span>
            <div>
              <h3>Write on the page</h3>
              <p>Pen, text or a move of what you already wrote. Writing never costs anything.</p>
            </div>
          </div>
          <div className="dash-how__step liquid">
            <span className="dash-how__n">2</span>
            <div>
              <h3>Mark this page</h3>
              <p>One credit leaves your day, and the page goes out with this paper's own mark scheme.</p>
            </div>
          </div>
          <div className="dash-how__step liquid">
            <span className="dash-how__n">3</span>
            <div>
              <h3>Read the correction</h3>
              <p>Every question: what the scheme wanted, what you wrote, the mark, and what it cost you.</p>
            </div>
          </div>
        </section>

        <p className="dash-foot">
          Writing is free. A credit is spent only when a page comes back marked — and it comes back if nothing does.
        </p>
      </div>
    </AppShell>
  );
}

function formatWhen(at: number) {
  const d = new Date(at);
  const today = new Date();
  const sameDay =
    d.getDate() === today.getDate() && d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
  const yesterday = new Date(today.getTime() - 86400000);
  const isYesterday =
    d.getDate() === yesterday.getDate() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getFullYear() === yesterday.getFullYear();
  if (sameDay) return `Today ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`;
  if (isYesterday) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function DashboardPage() {
  return (
    <RequireUser>
      <DashboardInner />
    </RequireUser>
  );
}
