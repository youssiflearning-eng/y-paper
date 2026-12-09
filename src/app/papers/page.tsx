"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell, CreditPill, RequireUser } from "@/components/AppShell";
import { SearchIcon } from "@/components/icons";
import {
  ALL_YEARS,
  PAPER_COUNT_BY_SUBJECT,
  PAPERS,
  SUBJECTS,
  filterCatalogue,
  groupBySession,
  paperLabel,
  paperSlug,
  type Paper,
  type SessionId,
  type SubjectId,
} from "@/lib/catalogue";
import { readerHref } from "@/lib/paperLinks";
import { useStore } from "@/lib/store";

const SESSION_NAMES: Record<SessionId, string> = { mj: "May/June", fm: "Feb/March", on: "Oct/Nov" };

function ChooseInner() {
  const router = useRouter();
  const { creditsLeft } = useStore();
  const [subject, setSubject] = useState<SubjectId>("chemistry");
  const [year, setYear] = useState<number | "all">("all");
  const [session, setSession] = useState<SessionId | "all">("all");
  const [paperNo, setPaperNo] = useState<number | "all">("all");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 200);
    return () => clearTimeout(t);
  }, [searchInput]);

  const results = useMemo(
    () => filterCatalogue({ subjectId: subject, year, session, paper: paperNo, search }),
    [subject, year, session, paperNo, search],
  );

  const groups = useMemo(() => groupBySession(results), [results]);
  const total = PAPER_COUNT_BY_SUBJECT[subject];
  const selected: Paper | undefined =
    results.find((p) => p.id === selectedId) ?? results[0];

  const countLine = search
    ? `${results.length} ${results.length === 1 ? "result" : "results"} for “${search}”, newest first`
    : year === "all" && session === "all" && paperNo === "all"
      ? `Showing the newest of ${total} papers`
      : `Showing ${results.length} of ${total} papers`;

  const openPaper = () => {
    if (!selected) return;
    router.push(`/paper/${paperSlug(selected)}?page=1`);
  };

  return (
    <AppShell>
      <div className="choose">
        <div className="choose__head">
          <h1 className="page-title">Choose a paper</h1>
          <CreditPill credits={creditsLeft} />
        </div>

        <div className="subject-tabs" role="tablist" aria-label="Subject">
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={subject === s.id}
              className={`subject-tab ${subject === s.id ? "is-active" : ""}`}
              onClick={() => setSubject(s.id)}
            >
              {s.name} {s.syllabus} <span>· {PAPER_COUNT_BY_SUBJECT[s.id]}</span>
            </button>
          ))}
        </div>

        <div className="filters liquid">
          <label className={`pill-select ${year !== "all" ? "is-on" : ""}`}>
            <select
              aria-label="Year"
              value={String(year)}
              onChange={(e) => setYear(e.target.value === "all" ? "all" : Number(e.target.value))}
            >
              <option value="all">All years</option>
              {ALL_YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>

          <label className={`pill-select ${session !== "all" ? "is-on" : ""}`}>
            <select
              aria-label="Session"
              value={session}
              onChange={(e) => setSession(e.target.value as SessionId | "all")}
            >
              <option value="all">All sessions</option>
              {(Object.keys(SESSION_NAMES) as SessionId[]).map((s) => (
                <option key={s} value={s}>
                  {SESSION_NAMES[s]}
                </option>
              ))}
            </select>
          </label>

          <label className={`pill-select ${paperNo !== "all" ? "is-on" : ""}`}>
            <select
              aria-label="Paper"
              value={String(paperNo)}
              onChange={(e) => setPaperNo(e.target.value === "all" ? "all" : Number(e.target.value))}
            >
              <option value="all">All papers</option>
              <option value="2">Paper 2</option>
              <option value="4">Paper 4</option>
              <option value="6">Paper 6</option>
            </select>
          </label>

          <div className="search-field">
            <SearchIcon />
            <input
              type="search"
              placeholder="Search a code, a year or a topic"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Search papers"
            />
          </div>
        </div>

        <p className="count-line">{countLine}</p>

        <div className="choose__grid">
          <div>
            {groups.length === 0 && (
              <div className="choose__empty">
                No paper matches that. Try another year, session or code.
              </div>
            )}

            {groups.map((g) => (
              <section className="session" key={g.key}>
                <div className="session__head">
                  <h2 className="session__title">{g.label}</h2>
                  <span className="session__count">{g.papers.length} papers</span>
                </div>
                <div className="paper-list">
                  {g.papers.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`paper-item ${selected?.id === p.id ? "is-selected" : ""}`}
                      onClick={() => setSelectedId(p.id)}
                    >
                      <span className="paper-item__code">{p.code}</span>
                      <span className="paper-item__name">
                        {paperLabel(p)} · variant {p.variant}
                      </span>
                      <span className="paper-item__session">{p.sessionLabel}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <aside className="selected-panel liquid" aria-live="polite">
            <p className="caps">Selected</p>
            {selected ? (
              <>
                <p className="selected-panel__code">
                  {selected.subjectName} {selected.code}
                </p>
                <p className="selected-panel__meta">
                  {paperLabel(selected)} · {selected.sessionLabel} · {selected.pages} pages. You can write on every
                  page for free. Marking a page costs 1 credit.
                </p>
                <div className="selected-panel__credits">
                  <span className="dots dots--sm" aria-hidden>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className={`dot ${n <= creditsLeft ? "is-filled" : ""}`} />
                    ))}
                  </span>
                  <span>
                    You have <b>{creditsLeft} credits</b> left today.{" "}
                    {creditsLeft > 0
                      ? `Enough to mark ${creditsLeft} ${creditsLeft === 1 ? "page" : "pages"}.`
                      : "Marking resumes after 00:00. You can still write."}
                  </span>
                </div>
                <div className="selected-panel__actions">
                  <button type="button" className="btn btn-solid" onClick={openPaper}>
                    Write &amp; mark
                  </button>
                  {(() => {
                    const href = readerHref(selected);
                    return href ? (
                      <Link className="btn btn-outline" href={href}>
                        Read the paper
                      </Link>
                    ) : (
                      <span className="selected-panel__nolink">
                        No file is linked for this paper yet.
                      </span>
                    );
                  })()}
                </div>
              </>
            ) : (
              <p className="small muted">Choose a paper to see its pages and cost.</p>
            )}
          </aside>
        </div>

        <p className="small muted" style={{ marginTop: 22 }}>
          {PAPERS.length} real extended papers across Chemistry 0620, Biology 0610 and Physics 0625: Paper 2, Paper 4
          and Paper 6, every variant, {ALL_YEARS[0]} back to {ALL_YEARS[ALL_YEARS.length - 1]}. That is everything PMT
          has posted; a newer series appears here on the next build, once its files can be opened. Every file opens in the
          reader. Papers and mark schemes are hosted by Physics &amp; Maths Tutor and remain their copyright and
          Cambridge International&rsquo;s — see <Link href="/terms">terms</Link>.
        </p>
      </div>
    </AppShell>
  );
}

export default function ChoosePaperPage() {
  return (
    <RequireUser>
      <ChooseInner />
    </RequireUser>
  );
}
