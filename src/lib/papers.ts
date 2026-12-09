import index from "@/data/paper-index.json";

export type IndexedPaper = {
  id: string;
  subjectCode: string;
  session: string;
  year: number;
  component: string;
  kind: string;
  questionUrl: string;
  markSchemeUrl: string;
  sourcePage: string;
  sourceHost: string;
  listedAt: string;
  durationMinutes: number | null;
  maxMarks: number | null;
  syllabusYears: string | null;
  insertUrl?: string;
};
export const papers: IndexedPaper[] = index.papers;
export const papersForCode = (code: string) => papers.filter(paper => paper.subjectCode === code);
