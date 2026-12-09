"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AppShell, CreditPill, RequireUser } from "@/components/AppShell";
import { SearchIcon } from "@/components/icons";
import {
  PAPERS,
  PAPERS_BY_ID,
  SUBJECTS,
  SUBJECT_BY_ID,
  groupBySession,
  paperSlug,
  type Paper,
  type SubjectId,
} from "@/lib/catalogue";
import { paperFiles } from "@/lib/paperLinks";
import { useStore } from "@/lib/store";

/** The three papers this build can open. */
const LIVE_PAPERS = [2, 4, 6] as const;
/** Named, but not in this build: listed so the shape of the exam is honest. */
const LISTED_PAPERS: { number: number; name: string; tier: string }[] = [
  { number: 1, name: "Multiple choice", tier: "Core" },
  { number: 3, name: "Theory", tier: "Core" },
  { number: 5, name: "Practical test", tier: "Paper 5" },
];

const MEMORY_KEY = "ypaper.chooser.v3";
type Memory = {
  subject?: SubjectId;
  series?: Partial<Record<SubjectId, string>>;
  zone?: Partial<Record<SubjectId, number>>;
};

const readMemory = (): Memory => {
  try {
    const raw = window.localStorage.getItem(MEMORY_KEY);
    return raw ? (JSON.parse(raw) as Memory) : {};
  } catch {
    return {};
  }
};

function ChooseInner() {
  const router = useRouter();
  const { creditsLeft, unlimited, marked, continueReading } = useStore();

  const [subject, setSubject] = useState<SubjectId>("chemistry");
  const [seriesKey, setSeriesKey] = useState<string | null>(null);
  const [zone, setZone] = useState<number | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [find, setFind] = useState("");
  const [highlight, setHighlight] = useState<string | null>(null);
  const [remembered, setRemembered] = useState<Memory>({});
  const [loaded, setLoaded] = useState(false);

  // what the student chose last time, so a returning visitor lands where they left
  useEffect(() => {
    const memory = readMemory();
    setRemembered(memory);
    if (memory.subject) setSubject(memory.subject);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const next: Memory = {
      subject,
      series: { ...remembered.series, [subject]: seriesKey ?? undefined },
      zone: { ...remembered.zone, ...(zone ? { [subject]: zone } : {}) },
    };
    setRemembered(next);
    try {
      window.localStorage.setItem(MEMORY_KEY, JSON.stringify(next));
    } catch {
      /* private mode: the screen still works, it just forgets */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, subject, seriesKey, zone]);

  const groups = useMemo(() => groupBySession(PAPERS.filter((p) => p.subjectId === subject)), [subject]);
  const active = useMemo(() => groups.find((g) => g.key === seriesKey) ?? groups[0], [groups, seriesKey]);

  useEffect(() => {
    if (!loaded) return;
    const wanted = remembered.series?.[subject];
    if (wanted && groups.some((g) => g.key === wanted)) setSeriesKey(wanted);
    else setSeriesKey(groups[0]?.key ?? null);
    // only when the subject changes or the first load settles
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subject, loaded]);

  const variants = useMemo(
    () => Array.from(new Set(active?.papers.map((p) => p.variant) ?? [])).sort((a, b) => a - b),
    [active],
  );

  const zoneNow = useMemo(() => {
    if (zone && variants.includes(zone)) return zone;
    const rememberedZone = remembered.zone?.[subject];
    if (rememberedZone && variants.includes(rememberedZone)) return rememberedZone;
    return variants[0] ?? 1;
  }, [zone, variants, remembered.zone, subject]);

  const totals = useMemo(() => {
    const all = PAPERS.filter((p) => p.subjectId === subject);
    return {
      files: all.length,
      papers: new Set(all.map((p) => `${p.year}-${p.sessionId}-${p.paper}`)).size,
    };
  }, [subject]);

  const years = useMemo(() => {
    const map = new Map<number, typeof groups>();
    for (const g of groups) {
      if (!map.has(g.year)) map.set(g.year, []);
      map.get(g.year)!.push(g);
    }
    return Array.from(map.entries()).sort((a, b) => b[0] - a[0]);
  }, [groups]);

  const pick = (number: number): Paper | null => {
    const inSeries = active?.papers.filter((p) => p.paper === number) ?? [];
    if (!inSeries.length) return null;
    return inSeries.find((p) => p.variant === zoneNow) ?? inSeries[0];
  };

  const markedCount = (paper: Paper) => marked.filter((m) => m.paperId === paper.id).length;

  const lastOpened = useMemo(() => {
    const fromContinue = continueReading ? PAPERS_BY_ID[continueReading.paperId] : undefined;
    if (fromContinue && fromContinue.subjectId === subject) {
      return { paper: fromContinue, page: continueReading!.page };
    }
    const record = marked.find((m) => PAPERS_BY_ID[m.paperId]?.subjectId === subject);
    if (record) {
      const paper = PAPERS_BY_ID[record.paperId];
      if (paper) return { paper, page: record.page };
    }
    return null;
  }, [continueReading, marked, subject]);

  const open = (paper: Paper) => {
    if (!paperFiles(paper)) return;
    setZone(paper.variant);
    router.push(`/paper/${paperSlug(paper)}?page=1`);
  };

  const syllabus = active?.papers[0]?.syllabus ?? SUBJECT_BY_ID[subject].syllabus;
  const subjectInfo = SUBJECT_BY_ID[subject];
  const nameFor = (number: number) => subjectInfo.paperTypes.find((t) => t.number === number)?.name ?? "";

  if (!active) {
    return (
      <AppShell>
        <div className="chooser">
          <p className="chooser__empty">No papers in this subject yet.</p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="chooser">
        <header className="chooser__head">
          <div>
            <h1 className="chooser__title">Choose a paper</h1>
            <p className="chooser__sub">
              {subjectInfo.name} {subjectInfo.syllabus} · A*–G · {totals.files} files · {totals.papers} papers
            </p>
          </div>
          <CreditPill credits={creditsLeft} unlimited={unlimited} />
        </header>

        <div className="segmented" role="tablist" aria-label="Subject">
          {SUBJECTS.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={subject === s.id}
              className={`segmented__tab ${subject === s.id ? "is-active" : ""}`}
              onClick={() => {
                setSubject(s.id);
                setZone(null);
                setZoneOpen(false);
                setHighlight(null);
              }}
            >
              {s.name} <span>{s.syllabus}</span>
            </button>
          ))}
        </div>

        <div className="chooser__tools">
          <label className="code-search">
            <SearchIcon size={15} />
            <input
              type="search"
              value={find}
              placeholder="Type a code, e.g. 0620/42"
              aria-label="Find a paper by its code"
              onChange={(event) => {
                const value = event.target.value.trim();
                setFind(value);
                setHighlight(null);
                if (value.length < 4) return;
                const hit = PAPERS.find(
                  (p) =>
                    p.subjectId === subject &&
                    (p.code.replace("/", "").toLowerCase() === value.replace(/[\s/]/g, "").toLowerCase() ||
                      p.code.toLowerCase().startsWith(value.toLowerCase())),
                );
                if (!hit) return;
                setSeriesKey(`${hit.sessionId}-${hit.year}`);
                setZone(hit.variant);
                setHighlight(hit.id);
              }}
            />
          </label>
          <p className="chooser__hint">Papers 2, 4 and 6 · variant resolved for you</p>
        </div>

        <div className="chooser__grid">
          {/* the series: newest first, grouped by the year they belong to */}
          <aside className="series" aria-label="Examination series">
            <p className="series__caps">Series</p>
            <div className="series__scroll">
              {years.map(([year, list]) => (
                <div key={year} className="series__group">
                  <p className="series__year">{year}</p>
                  {list.map((g) => (
                    <button
                      key={g.key}
                      type="button"
                      className={`series__row ${g.key === active.key ? "is-active" : ""}`}
                      aria-current={g.key === active.key ? "true" : undefined}
                      onClick={() => {
                        setSeriesKey(g.key);
                        setZoneOpen(false);
                        setHighlight(null);
                      }}
                    >
                      <span className="series__name">{g.label}</span>
                      {g === groups[0] && g.key !== active.key && <span className="series__new">new</span>}
                      <span className="series__count">{g.papers.length}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
            <p className="series__foot">{groups.length} series · newest first</p>
          </aside>

          <section className="papers">
            <div className="papers__head">
              <div>
                <h2 className="papers__title">{active.label}</h2>
                <p className="papers__meta">
                  {active.papers.length} {active.papers.length === 1 ? "file" : "files"} in this series · newest first
                </p>
                {lastOpened && (
                  <p className="papers__last">
                    Last opened:{" "}
                    <Link href={`/paper/${paperSlug(lastOpened.paper)}?page=${lastOpened.page}`}>
                      Paper {lastOpened.paper.paper} · page {lastOpened.page}
                    </Link>
                  </p>
                )}
              </div>

              {variants.length > 1 && (
                <div className={`variant ${zoneOpen ? "is-open" : ""}`}>
                  <p className="variant__line">
                    Variant {zoneNow} of {variants.length}
                    <button type="button" className="variant__change" onClick={() => setZoneOpen((o) => !o)}>
                      change
                    </button>
                  </p>
                  <p className="variant__hint">the same paper, another zone</p>
                  {zoneOpen && (
                    <div className="variant__chips" role="group" aria-label="Zone">
                      {variants.map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`variant__chip ${v === zoneNow ? "is-active" : ""}`}
                          onClick={() => {
                            setZone(v);
                            setZoneOpen(false);
                          }}
                        >
                          v{v}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="prow-group">
              {LIVE_PAPERS.map((number) => {
                const paper = pick(number);
                const count = paper ? markedCount(paper) : 0;
                const fallback = paper && paper.variant !== zoneNow;
                return (
                  <button
                    key={number}
                    type="button"
                    className={`prow ${paper ? "" : "is-missing"} ${paper && highlight === paper.id ? "is-found" : ""}`}
                    onClick={() => paper && open(paper)}
                    disabled={!paper}
                  >
                    <span className="prow__text">
                      <span className="prow__name">
                        Paper {number}
                        <span className="prow__tier">{nameFor(number)}</span>
                      </span>
                      <span className="prow__code">
                        {paper ? paper.code : `${syllabus}/0${number}${zoneNow}`}
                        {fallback && paper ? ` · the file we hold is variant ${paper.variant}` : ""}
                      </span>
                    </span>
                    <span className="prow__right">
                      {!paper ? (
                        <span className="prow__quiet">No file in this series</span>
                      ) : count ? (
                        <>
                          <span className="prow__marked">
                            {count} of {paper.pages}
                          </span>
                          <span className="prow__quiet">marked</span>
                        </>
                      ) : (
                        <>
                          <span className="prow__quiet only-desktop">Not started</span>
                          <span className="prow__open only-phone">Open</span>
                        </>
                      )}
                      {paper && <span className="prow__chev" aria-hidden>›</span>}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="prow-divider">Listed, not written here</p>

            <div className="prow-group prow-group--quiet">
              {LISTED_PAPERS.map((p) => (
                <div key={p.number} className="prow prow--listed">
                  <span className="prow__text">
                    <span className="prow__name">
                      Paper {p.number}
                      <span className="prow__tier">
                        {p.name}
                        {p.number !== 5 ? ` (${p.tier})` : ""}
                      </span>
                    </span>
                    <span className="prow__code">
                      {syllabus}/0{p.number}
                      {zoneNow}
                    </span>
                  </span>
                  <span className="prow__right">
                    <span className="prow__chip">not written here</span>
                  </span>
                </div>
              ))}
            </div>

            <p className="chooser__note">
              Every series PMT has posted, every variant we hold. Files open in the reader and are marked against their
              own mark scheme. Papers and mark schemes stay the copyright of Physics &amp; Maths Tutor and Cambridge
              International — see <Link href="/terms">terms</Link>.
            </p>
          </section>
        </div>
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
