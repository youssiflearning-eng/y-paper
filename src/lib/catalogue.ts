/**
 * The catalogue: Cambridge IGCSE Chemistry 0620, Biology 0610 and Physics 0625.
 * Extended tier only — Paper 2 (Multiple Choice), Paper 4 (Theory) and
 * Paper 6 (Alternative to Practical).
 *
 * Every paper is identified the way a student knows it: syllabus code, paper
 * and variant, session and year (0620/42 · May/June 2024).
 *
 * The list is not invented. It is built from src/lib/pmt.generated.json, which
 * `npm run pmt` writes by reading Physics & Maths Tutor's own listing pages and
 * checking that every file answers. A paper only appears here if its question
 * paper can actually be opened. If that file is empty — a machine with no
 * network — the catalogue falls back to the session pattern Cambridge prints,
 * and papers say plainly that no file is linked.
 */

import pmtData from "./pmt.generated.json";

export type SubjectId = "chemistry" | "biology" | "physics";
export type SessionId = "mj" | "fm" | "on";

export type PaperType = {
  number: 2 | 4 | 6;
  name: string;
  tier: "Extended";
  pages: number;
  blurb: string;
};

export type Subject = {
  id: SubjectId;
  name: string;
  syllabus: string;
  paperTypes: PaperType[];
};

export type Paper = {
  id: string;
  code: string; // 0620/42
  syllabus: string;
  subjectId: SubjectId;
  subjectName: string;
  paper: 2 | 4 | 6;
  paperName: string;
  variant: number;
  sessionId: SessionId;
  session: string; // May/June
  sessionLabel: string; // May/June 2026
  sessionShort: string; // M/J 2026
  year: number;
  pages: number;
  credits: number; // most it could cost
  sortKey: number;
};

export const SUBJECTS: Subject[] = [
  {
    id: "chemistry",
    name: "Chemistry",
    syllabus: "0620",
    paperTypes: [
      { number: 2, name: "Multiple Choice", tier: "Extended", pages: 16, blurb: "Forty questions, four options each." },
      { number: 4, name: "Theory", tier: "Extended", pages: 16, blurb: "Structured questions, written answers." },
      { number: 6, name: "Alternative to Practical", tier: "Extended", pages: 12, blurb: "Practical skills on paper." },
    ],
  },
  {
    id: "biology",
    name: "Biology",
    syllabus: "0610",
    paperTypes: [
      { number: 2, name: "Multiple Choice", tier: "Extended", pages: 16, blurb: "Forty questions, four options each." },
      { number: 4, name: "Theory", tier: "Extended", pages: 16, blurb: "Structured questions, written answers." },
      { number: 6, name: "Alternative to Practical", tier: "Extended", pages: 12, blurb: "Practical skills on paper." },
    ],
  },
  {
    id: "physics",
    name: "Physics",
    syllabus: "0625",
    paperTypes: [
      { number: 2, name: "Multiple Choice", tier: "Extended", pages: 16, blurb: "Forty questions, four options each." },
      { number: 4, name: "Theory", tier: "Extended", pages: 16, blurb: "Structured questions, written answers." },
      { number: 6, name: "Alternative to Practical", tier: "Extended", pages: 12, blurb: "Practical skills on paper." },
    ],
  },
];

export const SUBJECT_BY_ID = Object.fromEntries(SUBJECTS.map((s) => [s.id, s])) as Record<SubjectId, Subject>;

export const SESSIONS: { id: SessionId; name: string; short: string }[] = [
  { id: "mj", name: "May/June", short: "M/J" },
  { id: "fm", name: "Feb/March", short: "F/M" },
  { id: "on", name: "Oct/Nov", short: "O/N" },
];

const SESSION_NAME = { mj: "May/June", fm: "Feb/March", on: "Oct/Nov" } as const;
const SESSION_SHORT = { mj: "M/J", fm: "F/M", on: "O/N" } as const;

type PmtFiles = { qp: string; ms?: string };

const PMT = (pmtData as { papers: Record<string, PmtFiles> }).papers;
const PMT_COUNT = Object.keys(PMT).length;

/** Where the list came from: the real files, or the fallback pattern. */
export const catalogueSource: "pmt" | "pattern" = PMT_COUNT > 0 ? "pmt" : "pattern";
export const catalogueGeneratedAt: string | null = (pmtData as { generatedAt: string | null }).generatedAt;

const SESSION_RANK: Record<SessionId, number> = { mj: 3, fm: 2, on: 1 };

/** 0620-42-2024-on → a paper, or nothing if the slug is not one we recognise. */
function paperFromSlug(slug: string): Paper | null {
  const m = slug.match(/^(0620|0610|0625)-(2|4|6)(\d)-(\d{4})-(mj|fm|on)$/);
  if (!m) return null;
  const syllabus = m[1];
  const subject = SUBJECTS.find((s) => s.syllabus === syllabus);
  if (!subject) return null;
  const paperNo = Number(m[2]) as 2 | 4 | 6;
  const type = subject.paperTypes.find((t) => t.number === paperNo);
  if (!type) return null;
  const variant = Number(m[3]);
  const year = Number(m[4]);
  const sessionId = m[5] as SessionId;
  const code = `${syllabus}/${paperNo}${variant}`;
  return {
    id: slug,
    code,
    syllabus,
    subjectId: subject.id,
    subjectName: subject.name,
    paper: paperNo,
    paperName: type.name,
    variant,
    sessionId,
    session: SESSION_NAME[sessionId],
    sessionLabel: `${SESSION_NAME[sessionId]} ${year}`,
    sessionShort: `${SESSION_SHORT[sessionId]} ${year}`,
    year,
    pages: type.pages,
    credits: type.pages,
    sortKey: (year * 10 + SESSION_RANK[sessionId]) * 100 - (paperNo * 10 + variant),
  };
}

/** Builds the list from the files PMT actually hosts. */
function buildFromPmt(): Paper[] {
  const out: Paper[] = [];
  for (const slug of Object.keys(PMT)) {
    const paper = paperFromSlug(slug);
    if (paper) out.push(paper);
  }
  return out.sort((a, b) => b.sortKey - a.sortKey);
}

/**
 * The fallback: the sessions Cambridge prints, whether or not a file is known.
 * Used only when the generated list is empty, so a build without network still
 * produces a working app.
 */
const YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016];

function sessionOrder(): { id: SessionId; year: number }[] {
  const out: { id: SessionId; year: number }[] = [];
  for (const year of YEARS) {
    out.push({ id: "mj", year });
    out.push({ id: "fm", year });
    out.push({ id: "on", year: year - 1 });
  }
  return out;
}

function buildFromPattern(): Paper[] {
  const papers: Paper[] = [];
  const order = sessionOrder();
  order.forEach((s, sessionIndex) => {
    SUBJECTS.forEach((subject) => {
      subject.paperTypes.forEach((type) => {
        const variants = s.id === "fm" ? [2] : [1, 2, 3];
        variants.forEach((variant) => {
          const code = `${subject.syllabus}/${type.number}${variant}`;
          const sessionLabel = `${SESSION_NAME[s.id]} ${s.year}`;
          papers.push({
            id: `${code}-${s.id}-${s.year}`,
            code,
            syllabus: subject.syllabus,
            subjectId: subject.id,
            subjectName: subject.name,
            paper: type.number,
            paperName: type.name,
            variant,
            sessionId: s.id,
            session: SESSION_NAME[s.id],
            sessionLabel,
            sessionShort: `${SESSION_SHORT[s.id]} ${s.year}`,
            year: s.year,
            pages: type.pages,
            credits: type.pages,
            sortKey: (order.length - sessionIndex) * 1000 - (type.number * 10 + variant),
          });
        });
      });
    });
  });
  return papers.sort((a, b) => b.sortKey - a.sortKey);
}

function buildCatalogue(): Paper[] {
  return PMT_COUNT > 0 ? buildFromPmt() : buildFromPattern();
}

export const PAPERS: Paper[] = buildCatalogue();

export const PAPERS_BY_ID = Object.fromEntries(PAPERS.map((p) => [p.id, p])) as Record<string, Paper>;

export const PAPER_COUNT_BY_SUBJECT: Record<SubjectId, number> = SUBJECTS.reduce(
  (acc, s) => ({ ...acc, [s.id]: PAPERS.filter((p) => p.subjectId === s.id).length }),
  {} as Record<SubjectId, number>,
);

export const ALL_YEARS = Array.from(new Set(PAPERS.map((p) => p.year))).sort((a, b) => b - a);

export type SessionGroup = {
  key: string;
  label: string;
  short: string;
  year: number;
  sessionId: SessionId;
  papers: Paper[];
};

export function groupBySession(papers: Paper[]): SessionGroup[] {
  const map = new Map<string, SessionGroup>();
  for (const p of papers) {
    const key = `${p.sessionId}-${p.year}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        label: p.sessionLabel,
        short: p.sessionShort,
        year: p.year,
        sessionId: p.sessionId,
        papers: [],
      });
    }
    map.get(key)!.papers.push(p);
  }
  const groups = Array.from(map.values());
  for (const g of groups) g.papers.sort((a, b) => a.paper * 10 + a.variant - (b.paper * 10 + b.variant));
  groups.sort((a, b) => b.papers[0].sortKey - a.papers[0].sortKey);
  return groups;
}

export function paperTitle(p: Paper): string {
  return `${p.subjectName} ${p.code}`;
}

export function paperSubtitle(p: Paper): string {
  return `Paper ${p.paper} · ${p.paperName} (Extended) · ${p.sessionLabel}`;
}

export function paperLabel(p: Paper): string {
  return `Paper ${p.paper} · ${p.paperName} (Extended)`;
}

/** A stable slug for a paper: 0620-42-2026-mj */
export function paperSlug(p: Paper): string {
  return `${p.syllabus}-${p.paper}${p.variant}-${p.year}-${p.sessionId}`;
}

export function findPaperBySlug(slug: string): Paper | undefined {
  return PAPERS.find((p) => paperSlug(p) === slug);
}

export function findPaperByCode(code: string): Paper | undefined {
  return PAPERS.find((p) => p.code === code);
}

export type CatalogueFilter = {
  subjectId: SubjectId;
  year: number | "all";
  session: SessionId | "all";
  paper: number | "all";
  search: string;
};

export function filterCatalogue(filter: CatalogueFilter): Paper[] {
  const q = filter.search.trim().toLowerCase();
  return PAPERS.filter((p) => {
    if (p.subjectId !== filter.subjectId) return false;
    if (filter.year !== "all" && p.year !== filter.year) return false;
    if (filter.session !== "all" && p.sessionId !== filter.session) return false;
    if (filter.paper !== "all" && p.paper !== filter.paper) return false;
    if (!q) return true;
    const hay = `${p.code} ${p.paperName} ${p.sessionLabel} ${p.year} ${p.subjectName} ${p.syllabus} paper ${p.paper} variant ${p.variant}`.toLowerCase();
    return hay.includes(q);
  });
}
