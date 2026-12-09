"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell, RequireUser } from "@/components/AppShell";
import { useStore } from "@/lib/store";

type Probe = {
  channels: number;
  answered: number;
  results: { channel: number; status: number; why: string; ms: number; answered: boolean }[];
};

type Status = {
  owner: string;
  owners: string[];
  unlimited: boolean;
  credits: { daily: number; countedForOthers: boolean };
  marking: { ready: boolean; channels: number; modelOverrides: number };
  checkedAt: number;
};

function AdminInner() {
  const { isOwner, user, getIdToken, unlimited } = useStore();
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [probe, setProbe] = useState<Probe | null>(null);
  const [probing, setProbing] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    const token = await getIdToken();
    if (!token) {
      setError("Sign in again to read the panel.");
      setBusy(false);
      return;
    }
    try {
      const res = await fetch("/api/admin/status", {
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!res.ok) {
        setError(res.status === 404 ? "This page belongs to one account only." : "The panel could not be read.");
        setStatus(null);
      } else {
        setStatus((await res.json()) as Status);
      }
    } catch {
      setError("The panel could not be reached.");
    } finally {
      setBusy(false);
    }
  }, [getIdToken]);

  const runProbe = useCallback(async () => {
    setProbing(true);
    const token = await getIdToken();
    if (!token) {
      setProbing(false);
      return;
    }
    try {
      const res = await fetch("/api/admin/probe", {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      setProbe(res.ok ? ((await res.json()) as Probe) : null);
    } catch {
      setProbe(null);
    } finally {
      setProbing(false);
    }
  }, [getIdToken]);

  useEffect(() => {
    if (isOwner) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOwner]);

  if (!isOwner) {
    return (
      <AppShell>
        <div className="admin">
          <h1 className="page-title">Nothing here</h1>
          <p className="page-sub">
            This page belongs to the account that runs y-Paper. You are signed in as {user?.email || "someone else"}.
          </p>
          <p style={{ marginTop: 18 }}>
            <Link className="btn btn-outline" href="/dashboard">
              Back to the dashboard
            </Link>
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="admin">
        <div className="page-head">
          <div>
            <h1 className="page-title">Admin</h1>
            <p className="page-sub">Only this account sees this page. Only this account skips the count.</p>
          </div>
          <button type="button" className="btn btn-outline" onClick={() => void load()} disabled={busy}>
            {busy ? "Checking…" : "Check again"}
          </button>
        </div>

        {error && (
          <p className="admin__error" role="status">
            {error}
          </p>
        )}

        <div className="admin__grid">
          <section className="admin__card liquid">
            <p className="caps">This account</p>
            <p className="admin__big">{user?.email || "—"}</p>
            <p className="admin__line">
              {unlimited ? "Unlimited marking, never counted." : "Marking is being counted for this session."} Everyone
              else gets {status?.credits.daily ?? 5} pages a day.
            </p>
            <p className="admin__line small muted">
              Owner list: {(status?.owners ?? ["youssif.a.ibrahim@gmail.com"]).join(", ")}
            </p>
          </section>

          <section className="admin__card liquid">
            <p className="caps">y-Paper&rsquo;s AI</p>
            <p className="admin__big">
              {status ? (status.marking.ready ? `${status.marking.channels} channels ready` : "Not configured") : "…"}
            </p>
            <p className="admin__line">
              Every channel is tried in turn until one marks the page, so a single busy service never shows up as an
              error. The services are named only in the server environment.
            </p>
            {status && status.marking.modelOverrides > 0 && (
              <p className="admin__line small muted">{status.marking.modelOverrides} model overrides set</p>
            )}
          </section>

          <section className="admin__card liquid">
            <p className="caps">Credits</p>
            <p className="admin__big">Counted on the server</p>
            <p className="admin__line">
              A page is charged once, before any model is asked, and refunded if nothing comes back. The browser can
              lower its own count but never raise it: the Firestore rules refuse a bigger number, so editing a document
              in the console gives no pages.
            </p>
          </section>

          <section className="admin__card liquid">
            <p className="caps">Keys</p>
            <p className="admin__big">Never in the browser</p>
            <p className="admin__line">
              The bundle carries the Firebase project config and nothing else. Marking keys live in the server
              environment, are read inside a route handler, and are never sent back in a response or an error message.
            </p>
          </section>
        </div>

        <section className="admin__card liquid admin__probe">
          <div className="admin__probe-head">
            <div>
              <p className="caps">Test y-Paper&rsquo;s AI</p>
              <p className="admin__line">
                Sends one pixel and one line to every channel in turn and reports what each one said. Nothing is
                charged and no paper is used.
              </p>
            </div>
            <button type="button" className="btn btn-solid" onClick={() => void runProbe()} disabled={probing}>
              {probing ? "Testing…" : "Run the test"}
            </button>
          </div>

          {probe && (
            <>
              <p className="admin__big">
                {probe.answered} of {probe.channels} answered
              </p>
              <ul className="admin__probe-list">
                {probe.results.map((r) => (
                  <li key={r.channel} className={r.answered ? "is-ok" : "is-bad"}>
                    <span>channel {r.channel}</span>
                    <span>
                      {r.status || "—"} · {r.why}
                    </span>
                    <span>{Math.round(r.ms / 100) / 10}s</span>
                  </li>
                ))}
              </ul>
              <p className="admin__line small muted">
                Send this list if marking still fails — it says which part broke without naming anything.
              </p>
            </>
          )}
        </section>

        {status && (
          <p className="admin__stamp">
            Checked {new Date(status.checkedAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
          </p>
        )}
      </div>
    </AppShell>
  );
}

export default function AdminPage() {
  return (
    <RequireUser>
      <AdminInner />
    </RequireUser>
  );
}
