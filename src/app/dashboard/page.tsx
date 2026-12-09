"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell, RequireUser } from "@/components/AppShell";
import { PAPERS_BY_ID, paperSlug } from "@/lib/catalogue";
import { useStore } from "@/lib/store";

function greetingFor(now: Date) {
  const h = now.getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

function rank(score: number, total: number) {
  if (score === total) return "green";
  if (score < total / 2) return "red";
  return "mint";
}

function DashboardInner() {
  const { user, creditsLeft, unlimited, resetLabel, countdownLabel, continueReading, marked, setContinue } = useStore();
  const [entered, setEntered] = useState(false);
  const [dotCount, setDotCount] = useState(0);

  useEffect(() => {
    setEntered(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDotCount(creditsLeft);
      return;
    }
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i <= creditsLeft; i++) {
      timers.push(setTimeout(() => setDotCount(i), i * 160));
    }
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const contPaper = continueReading ? PAPERS_BY_ID[continueReading.paperId] : undefined;
  const now = new Date();
  const recent = marked.slice(0, 4);

  return (
    <AppShell>
      <div className="dash">
        <div className="page-head">
          <div>
            <h1 className={`dash__greet ink-write ${entered ? "is-written" : ""}`}>
              Welcome back, {user?.name?.split(" ")[0] ?? "Youssif"}
            </h1>
            <p className="page-sub">
              {now.toLocaleDateString("en-GB", { weekday: "long" })}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className="avatar" aria-hidden>
              {user?.name?.[0] ?? "Y"}
            </span>
          </div>
        </div>

        <div className="dash__grid">
          <section className="dash__card dash__credits liquid" aria-label="Today's credits">
            <p className="caps">Today&rsquo;s credits</p>
            <div className="dots dots--lg" style={{ marginTop: 4 }}>
              {unlimited ? (
                <span className="dot is-filled" />
              ) : (
                [1, 2, 3, 4, 5].map((n) => (
                  <span key={n} className={`dot ${n <= dotCount ? "is-filled" : ""}`} />
                ))
              )}
            </div>
            <p className="dash__credits-count">{unlimited ? "Unlimited" : `${creditsLeft} of 5 left`}</p>
            <p className="dash__credits-line">
              {unlimited
                ? "The owner account is never counted. Every page can be marked."
                : `1 credit = 1 corrected page. New credits at ${resetLabel}, in ${countdownLabel}.`}
            </p>
          </section>

          <section className="dash__card dash__continue liquid" aria-label="Continue">
            <p className="caps">Continue</p>
            {contPaper ? (
              <>
                <p className="dash__continue-name">
                  {contPaper.subjectName} {contPaper.code}
                </p>
                <p className="dash__continue-meta">
                  Page {continueReading?.page} of {contPaper.pages} · {contPaper.sessionLabel}
                </p>
                <div className="progress">
                  <span style={{ width: `${((continueReading?.page ?? 1) / contPaper.pages) * 100}%` }} />
                </div>
                <Link
                  href={`/paper/${paperSlug(contPaper)}?page=${continueReading?.page ?? 1}`}
                  className="btn btn-solid"
                  style={{ width: "fit-content" }}
                >
                  Open page {continueReading?.page}
                </Link>
              </>
            ) : (
              <>
                <p className="dash__continue-name">No page open</p>
                <p className="dash__continue-meta">Pick a paper and the page you are on waits here.</p>
                <div className="progress">
                  <span style={{ width: "0%" }} />
                </div>
                <Link href="/papers" className="btn btn-solid" style={{ width: "fit-content" }}>
                  Choose a paper
                </Link>
              </>
            )}
          </section>

          <section className="dash__card dash__recent" aria-label="Recent marked pages">
            <h2 className="dash__card-title">Recent marked pages</h2>
            {recent.length === 0 ? (
              <p className="small muted" style={{ padding: "16px 8px" }}>
                Nothing marked yet. Your first marked page will sit here with its score.
              </p>
            ) : (
              recent.map((m) => {
                const paper = PAPERS_BY_ID[m.paperId];
                const kind = rank(m.result.total, m.result.available);
                return (
                  <Link key={m.id} href={`/marked/${m.id}`} className="recent-row">
                    <span>
                      <span className="recent-row__name">
                        {paper?.code ?? m.paperId}, page {m.page}
                      </span>
                      <span className="recent-row__when">{formatWhen(m.createdAt)}</span>
                    </span>
                    <span className={`score-chip score-chip--${kind}`}>
                      {m.result.total}/{m.result.available}
                    </span>
                  </Link>
                );
              })
            )}
          </section>

          <section className="dash__card dash__ready" aria-label="Choose a paper">
            <p className="dash__ready-title">Ready for another?</p>
            <p>Choose a paper and write.</p>
            <Link href="/papers" className="btn btn-solid">
              Choose a paper
            </Link>
          </section>
        </div>

        <p className="small muted" style={{ marginTop: 18 }}>
          Writing is free. A credit is spent only when a page comes back marked.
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
