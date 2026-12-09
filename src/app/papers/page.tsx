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

const MEMORY_KEY = "ypaper.chooser.v2";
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
  const active = useMemo(
    () => groups.find((g) => g.key === seriesKey) ?? groups[0],
    [groups, seriesKey],
  );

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

  const subjects = useMemo(
    () =>
      SUBJECTS.map((s) => ({
        ...s,
        files: PAPERS.filter((p) => p.subjectId === s.id).length,
      })),
    [],
  );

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
  const paperTypes = SUBJECT_BY_ID[subject].paperTypes;
  const nameFor = (number: number) => paperTypes.find((t) => t.number === number)?.name ?? "";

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
        {/* the subject: always three, always in the same order */}
        <div className="chooser__tabs">
          <div className="tabs-glass liquid" role="tablist" aria-label="Subject">
            {subjects.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={subject === s.id}
                className={`tabs-glass__tab ${subject === s.id ? "is-active" : ""}`}
                onClick={() => {
                  setSubject(s.id);
                  setZone(null);
                  setZoneOpen(false);
                }}
              >
                {s.name} {s.syllabus}
              </button>
            ))}
          </div>
          <p className="chooser__under">A*–G syllabus · {papersWord(groups)}</p>

          {/* the one shortcut: a code takes you to the series that holds it */}
          <label className="code-search">
            <SearchIcon size={14} />
            <input
              type="search"
              value={find}
              placeholder="Have the code? 0620/42"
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
        </div>

        {/* the series rail, newest first, grouped by year */}
        <aside className="rail liquid" aria-label="Examination series">
          <p className="rail__caps">Series</p>
          <div className="rail__scroll">
            {years.map(([year, list]) => (
              <div key={year} className="rail__year">
                <p className="rail__year-label">{year}</p>
                {list.map((g) => {
                  const isNew = g === groups[0];
                  return (
                    <button
                      key={g.key}
                      type="button"
                      className={`rail__row ${g.key === active.key ? "is-active" : ""}`}
                      aria-current={g.key === active.key ? "true" : undefined}
                      onClick={() => {
                        setSeriesKey(g.key);
                        setZoneOpen(false);
                      }}
                    >
                      <span className="rail__name">{g.label}</span>
                      {isNew && g.key !== active.key && <span className="rail__new">new</span>}
                      <span className="rail__count">{g.papers.length}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="rail__foot">
            {groups.length} series · newest first
          </p>
        </aside>

        <main className="chooser__main">
          <div className="choices__head">
            <div className="choices__title-block">
              <h1 className="choices__title">{active.label}</h1>
              <p className="choices__meta">
                {active.papers.length} {active.papers.length === 1 ? "file" : "files"} in this series · newest first
              </p>
              {lastOpened && (
                <p className="choices__last">
                  Last opened:{" "}
                  <Link href={`/paper/${paperSlug(lastOpened.paper)}?page=${lastOpened.page}`}>
                    Paper {lastOpened.paper.paper} · page {lastOpened.page}
                  </Link>
                </p>
              )}
            </div>

            <div
              className={`variant ${zoneOpen ? "is-open" : ""}`}
              hidden={variants.length < 2}
            >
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
          </div>

          <div className="choices__list">
            {LIVE_PAPERS.map((number) => {
              const paper = pick(number);
              const count = paper ? markedCount(paper) : 0;
              const fallback = paper && paper.variant !== zoneNow;
              return (
                <button
                  key={number}
                  type="button"
                  className={`crow ${paper ? "" : "is-missing"} ${paper && highlight === paper.id ? "is-found" : ""}`}
                  onClick={() => paper && open(paper)}
                  disabled={!paper}
                >
                  <span className="crow__left">
                    <span className="crow__name">
                      Paper {number} <span className="crow__tier">{nameFor(number)}</span>
                    </span>
                    <span className="crow__code">
                      {paper ? paper.code : `${syllabus}/0${number}${zoneNow}`}
                      {fallback && paper ? ` · the file we hold is variant ${paper.variant}` : ""}
                    </span>
                  </span>
                  <span className="crow__right">
                    {!paper ? (
                      <span className="crow__status">No file in this series</span>
                    ) : count ? (
                      <span className="crow__marked">
                        <b>
                          {count} / {paper.pages}
                        </b>
                        <span className="only-desktop"> marked</span>
                      </span>
                    ) : (
                      <>
                        <span className="crow__status only-desktop">Not started</span>
                        <span className="crow__status only-phone">Open</span>
                      </>
                    )}
                  </span>
                </button>
              );
            })}

            <p className="choices__divider">Listed, not written here</p>

            {LISTED_PAPERS.map((p) => (
              <div key={p.number} className="crow crow--listed">
                <span className="crow__left">
                  <span className="crow__name">
                    Paper {p.number} <span className="crow__tier">{p.name}</span>
                    {p.number !== 5 && <span className="crow__tier"> ({p.tier})</span>}
                  </span>
                  <span className="crow__code">
                    {syllabus}/0{p.number}
                    {zoneNow}
                  </span>
                </span>
                <span className="crow__right">
                  <span className="crow__chip">not written here</span>
                </span>
              </div>
            ))}
          </div>

          <p className="chooser__note">
            Papers 2, 4 and 6 for {SUBJECT_BY_ID[subject].name} {syllabus}, every series PMT has posted, every variant we
            hold. Files open in the reader and are marked against their own mark scheme. Papers and mark schemes stay
            the copyright of Physics &amp; Maths Tutor and Cambridge International — see <Link href="/terms">terms</Link>.
          </p>
        </main>

        <div className="chooser__pill">
          <CreditPill credits={creditsLeft} unlimited={unlimited} />
        </div>
      </div>
    </AppShell>
  );
}

function papersWord(groups: { papers: Paper[] }[]): string {
  const all = groups.flatMap((g) => g.papers);
  const choices = new Set(all.map((p) => `${p.year}-${p.sessionId}-${p.paper}`)).size;
  return `${all.length} files · ${choices} papers after the variant collapse`;
}

export default function ChoosePaperPage() {
  return (
    <RequireUser>
      <ChooseInner />
    </RequireUser>
  );
}
