import { paperSlug, type Paper } from "./catalogue";

/**
 * Where the real paper lives.
 *
 * Cambridge does not host a public, stable URL per paper, so the app never
 * invents one. Two ways to point at a real file:
 *
 * 1. Paste exact links below for the papers you have. These open as they are.
 * 2. Set NEXT_PUBLIC_PAPER_URL_TEMPLATE to a pattern for the host you use, for
 *    example:
 *
 *      NEXT_PUBLIC_PAPER_URL_TEMPLATE=https://your-host.example/CIE/{syllabus}/{sessionCode}_qp_{paper}.pdf
 *
 *    Tokens: {syllabus} 0620 · {paper} 42 · {variant} 2 · {year} 2017
 *            {session} mj | fm | on · {sessionCode} s16 / w17 / m20 · {code} 0620/42
 *
 * With neither, the button is shown but disabled, with the reason beside it,
 * rather than linking somewhere that is not the paper.
 */

const EXACT: Record<string, string> = {
  // the four real Chemistry papers already in the owner's Drive
  "0620-41-2025-on": "https://drive.google.com/file/d/1qUepSROiSQir5oqZIBva9HaRJGW0KupT/view",
  "0620-42-2017-on": "https://drive.google.com/file/d/1xRAuV328Xh0ABk30H8sNUmGsntRUyjzP/view",
  "0620-41-2016-mj": "https://drive.google.com/file/d/1mPP-k476PBtYU7INu65PzMYZ9NxRCDAV/view",
  "0620-21-2024-on": "https://drive.google.com/file/d/12IcL1r5xrFb3rLYO27gt3WZlNGDU8XPv/view",
};

const TEMPLATE = process.env.NEXT_PUBLIC_PAPER_URL_TEMPLATE ?? "";

function sessionCode(paper: Paper): string {
  const yy = String(paper.year % 100).padStart(2, "0");
  const prefix = paper.sessionId === "mj" ? "s" : paper.sessionId === "on" ? "w" : "m";
  // an O/N paper is published in the October/November of its own teaching year
  return `${prefix}${yy}`;
}

export function paperUrl(paper: Paper): string | null {
  const slug = paperSlug(paper);
  if (EXACT[slug]) return EXACT[slug];
  if (!TEMPLATE) return null;
  return TEMPLATE.replace(/\{(syllabus|paper|variant|year|session|sessionCode|code)\}/g, (_, token: string) => {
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
}

export const paperLinksConfigured = Boolean(TEMPLATE) || Object.keys(EXACT).length > 0;
