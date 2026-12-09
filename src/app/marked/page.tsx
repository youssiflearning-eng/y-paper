"use client";

import Link from "next/link";
import { AppShell, RequireUser } from "@/components/AppShell";
import { PAPERS_BY_ID } from "@/lib/catalogue";
import { useStore } from "@/lib/store";

function rank(score: number, total: number) {
  if (score === total) return "green";
  if (score < total / 2) return "red";
  return "mint";
}

function MarkedListInner() {
  const { marked } = useStore();

  return (
    <AppShell>
      <div className="dash">
        <div className="page-head">
          <div>
            <h1 className="page-title">My marked pages</h1>
            <p className="page-sub">Every page you pressed Mark on, newest first.</p>
          </div>
        </div>

        {marked.length === 0 ? (
          <div className="empty-state">
            <p className="hand" style={{ fontSize: 28 }}>
              Nothing marked yet
            </p>
            <p>Choose a paper, write a page and press Mark. The rail will wait for you here.</p>
            <Link href="/papers" className="btn btn-solid">
              Choose a paper
            </Link>
          </div>
        ) : (
          <div style={{ marginTop: 20, borderTop: "1px solid var(--wash-12)" }}>
            {marked.map((m) => {
              const paper = PAPERS_BY_ID[m.paperId];
              const kind = rank(m.result.total, m.result.available);
              return (
                <Link key={m.id} href={`/marked/${m.id}`} className="paper-item" style={{ gridTemplateColumns: "1fr auto", padding: "14px 6px" }}>
                  <span>
                    <span className="recent-row__name">
                      {paper ? `${paper.subjectName} ${paper.code}` : m.paperId}, page {m.page}
                    </span>
                    <span className="recent-row__when">
                      {paper ? `Paper ${paper.paper} · ${paper.paperName} (Extended) · ${paper.sessionLabel}` : ""} ·{" "}
                      {new Date(m.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}{" "}
                      {new Date(m.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </span>
                  <span className={`score-chip score-chip--${kind}`}>
                    {m.result.total}/{m.result.available}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function MarkedListPage() {
  return (
    <RequireUser>
      <MarkedListInner />
    </RequireUser>
  );
}
