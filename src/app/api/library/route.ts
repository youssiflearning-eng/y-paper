import { NextResponse } from "next/server";
import { paperFiles } from "@/lib/paperLinks";
import {
  ALL_YEARS,
  PAPERS,
  PAPER_COUNT_BY_SUBJECT,
  catalogueGeneratedAt,
  catalogueSource,
} from "@/lib/catalogue";

export const dynamic = "force-static";

/**
 * A plain, public description of what is actually in the library.
 * Nothing here is a student's data — it is the same list the catalogue screen
 * shows — but it can be read by anyone (or any tool) without signing in, so
 * "how many papers, which years" is never a matter of trust.
 */
export function GET() {
  const files = PAPERS.reduce((n, p) => {
    const f = paperFiles(p);
    return n + (f?.qp ? 1 : 0) + (f?.ms ? 1 : 0);
  }, 0);

  const byYear: Record<string, number> = {};
  for (const p of PAPERS) byYear[String(p.year)] = (byYear[String(p.year)] ?? 0) + 1;

  return NextResponse.json({
    source: catalogueSource,
    generatedAt: catalogueGeneratedAt,
    papers: PAPERS.length,
    files,
    bySubject: PAPER_COUNT_BY_SUBJECT,
    years: ALL_YEARS,
    byYear,
  });
}
