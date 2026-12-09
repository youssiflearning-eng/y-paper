"use client";

import Link from "next/link";
import { AppShell, RequireUser } from "@/components/AppShell";
import { Glass, MintStage } from "@/components/Glass";
import { useStore } from "@/lib/store";

function CreditsInner() {
  const { creditsLeft, credits, resetLabel, countdownLabel, unlimited } = useStore();

  return (
    <AppShell>
      <div className="credits-page">
        <div className="page-head">
          <div>
            <h1 className="page-title">Credits</h1>
            <p className="page-sub">Shows the day&rsquo;s story, not a balance of money.</p>
          </div>
        </div>

        <MintStage className="cr-card" circle={{ x: -26, y: -34, size: 118 }}>
          <p className="caps">Today</p>
          <Glass tone="light" radius={999} bend={26} className="cr-pill">
            <div className="dots dots--lg">
              {unlimited ? (
                <span className="dot is-filled" />
              ) : (
                [1, 2, 3, 4, 5].map((n) => <span key={n} className={`dot ${n <= creditsLeft ? "is-filled" : ""}`} />)
              )}
            </div>
          </Glass>
          <p className="cr-big">{unlimited ? "Unlimited" : `${creditsLeft} of 5 left${creditsLeft === 0 ? ". Back at 00:00" : " today"}`}</p>
          <p className="cr-line">
            {unlimited
              ? "This is the account that runs y-Paper, so marking is never counted. Everyone else gets five pages a day."
              : creditsLeft === 0
                ? `New credits arrive at ${resetLabel}, in ${countdownLabel}. You can still write and read your marked pages.`
                : `1 credit = 1 corrected page. New credits at ${resetLabel}, in ${countdownLabel}.`}
          </p>
          {creditsLeft === 0 ? (
            <Link href="/papers" className="btn btn-mint-quiet" style={{ width: "fit-content", cursor: "pointer" }}>
              Marking resumes tonight
            </Link>
          ) : (
            <Link href="/papers" className="btn btn-solid" style={{ width: "fit-content" }}>
              Choose a paper
            </Link>
          )}
        </MintStage>

        <section className="cr-ledger">
          <h2 className="cr-ledger__title">The ledger</h2>
          <p className="small muted">Each credit spent or gained, ever.</p>
          <div style={{ marginTop: 10 }}>
            {credits.ledger.map((row) => (
              <div className="cr-row" key={row.id}>
                <span className="cr-row__time">
                  {new Date(row.at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
                </span>
                <span>{row.label}</span>
                <span className={`cr-row__delta ${row.delta > 0 ? "is-plus" : ""}`}>
                  {row.delta > 0 ? `+${row.delta}` : `−${Math.abs(row.delta)}`}
                </span>
              </div>
            ))}
          </div>
        </section>

        <p className="small muted" style={{ marginTop: 24 }}>
          Credits come back every day at 00:00 in your own time zone. Unused credits do not carry over. A credit is
          taken only when a page comes back marked, so a page that fails costs nothing and there is nothing to undo.
        </p>
      </div>
    </AppShell>
  );
}

export default function CreditsPage() {
  return (
    <RequireUser>
      <CreditsInner />
    </RequireUser>
  );
}
