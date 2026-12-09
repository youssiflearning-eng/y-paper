import pmtData from "./pmt.generated.json";
import { paperSlug, type Paper } from "./catalogue";

/**
 * Where a paper's two files live.
 *
 * They are hosted by Physics & Maths Tutor, not by us: nothing is copied into
 * this repository. `npm run pmt` rebuilds src/lib/pmt.generated.json from PMT's
 * own listings, and the app reads that map. A paper with no entry has no file,
 * and the app says so instead of linking somewhere that is not the paper.
 *
 * Copyright in every paper and mark scheme stays with PMT and Cambridge
 * International. See /terms.
 */

export type PaperFiles = { qp: string; ms?: string };

const PMT = (pmtData as { papers: Record<string, PaperFiles> }).papers;

/** The old Drive copies, kept only for the few papers PMT does not carry. */
const EXACT: Record<string, string> = {
  "0620-41-2025-on": "https://drive.google.com/file/d/1qUepSROiSQir5oqZIBva9HaRJGW0KupT/view",
  "0620-42-2017-on": "https://drive.google.com/file/d/1xRAuV328Xh0ABk30H8sNUmGsntRUyjzP/view",
  "0620-41-2016-mj": "https://drive.google.com/file/d/1mPP-k476PBtYU7INu65PzMYZ9NxRCDAV/view",
  "0620-21-2024-on": "https://drive.google.com/file/d/12IcL1r5xrFb3rLYO27gt3WZlNGDU8XPv/view",
};

const TEMPLATE = process.env.NEXT_PUBLIC_PAPER_URL_TEMPLATE ?? "";

function sessionCode(paper: Paper): string {
  const yy = String(paper.year % 100).padStart(2, "0");
  const prefix = paper.sessionId === "mj" ? "s" : paper.sessionId === "on" ? "w" : "m";
  return `${prefix}${yy}`;
}

export function paperFiles(paper: Paper): PaperFiles | null {
  const slug = paperSlug(paper);
  const pmt = PMT[slug];
  if (pmt?.qp) return pmt;
  const fallback = EXACT[slug];
  if (fallback) return { qp: fallback };
  if (!TEMPLATE) return null;
  const qp = TEMPLATE.replace(/\{(syllabus|paper|variant|year|session|sessionCode|code)\}/g, (_, token: string) => {
    switch (token) {
      case "syllabus":
        return paper.syllabus;
      case "paper":
        return `${paper.paper}${paper.variant}`;
      case "variant":
        return String(paper.variant);
      case "year":
        return String(paper.year);
      case "session":
        return paper.sessionId;
      case "sessionCode":
        return sessionCode(paper);
      case "code":
        return paper.code;
      default:
        return "";
    }
  });
  return { qp };
}

/** The question paper address, if there is one. */
export function paperUrl(paper: Paper): string | null {
  return paperFiles(paper)?.qp ?? null;
}

/** Our own reader, which opens the file inside the app. */
export function readerHref(paper: Paper): string | null {
  return paperFiles(paper) ? `/paper/${paperSlug(paper)}/read` : null;
}

export const paperLinksConfigured = Object.keys(PMT).length > 0 || Boolean(TEMPLATE) || Object.keys(EXACT).length > 0;
