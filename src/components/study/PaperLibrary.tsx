"use client";

import { useMemo, useState } from "react";
import { onboarding, studyApp as copy } from "@/content";
import resources from "@/data/external-resource-links.json";

type Subject = { id: string; name: string; code: string };
type ResourceLink = {
  id: string;
  board: "cambridge";
  level: "igcse";
  subjectCode: string;
  year: number;
  session: string;
  paper: number;
  variant: number;
  documentType: string;
  title: string;
  source_url: string;
  topics: string[];
  sourceQuestion: number | null;
};

const items = resources.items as ResourceLink[];

export function PaperLibrary({ subjects }: { subjects: Subject[] }) {
  const [subjectCode, setSubjectCode] = useState("all");
  const [year, setYear] = useState("all");
  const [session, setSession] = useState("all");
  const [documentType, setDocumentType] = useState("all");
  const [query, setQuery] = useState("");

  const availableSubjects = subjects;
  const years = useMemo(() => [...new Set(items.map((item) => item.year))].sort((a, b) => b - a), []);
  const visibleItems = items.filter((item) => {
    const searchText = `${item.title} ${item.subjectCode} ${item.year} ${item.session} ${item.paper} ${item.variant} ${item.documentType} ${item.topics.join(" ")}`.toLowerCase();
    return (subjectCode === "all" || item.subjectCode === subjectCode)
      && (year === "all" || item.year === Number(year))
      && (session === "all" || item.session === session)
      && (documentType === "all" || item.documentType === documentType)
      && searchText.includes(query.trim().toLowerCase());
  });

  return (
    <section className="mx-auto max-w-6xl" aria-labelledby="paper-library-title">
      <div className="max-w-3xl">
        <p className="eyebrow">{copy.papersEyebrow}</p>
        <h1 id="paper-library-title" className="mt-3 text-3xl font-semibold tracking-[-.05em] sm:text-4xl">{copy.papersTitle}</h1>
        <p className="mt-3 text-sm leading-6 text-burgundy/70">{copy.papersIntro}</p>
      </div>

      <div className="mt-6 grid gap-3 rounded-2xl border border-blush-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-semibold">{copy.paperSubject}<select className="field mt-1" value={subjectCode} onChange={(event) => setSubjectCode(event.target.value)}><option value="all">{copy.allMySubjects}</option>{availableSubjects.map((subject) => <option key={subject.code} value={subject.code}>{subject.name} · {subject.code}</option>)}</select></label>
        <label className="text-xs font-semibold">{copy.paperYear}<select className="field mt-1" value={year} onChange={(event) => setYear(event.target.value)}><option value="all">{copy.allYears}</option>{years.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs font-semibold">{copy.paperSession}<select className="field mt-1" value={session} onChange={(event) => setSession(event.target.value)}><option value="all">{copy.allSessions}</option>{onboarding.sessions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <label className="text-xs font-semibold">{copy.paperDocumentType}<select className="field mt-1" value={documentType} onChange={(event) => setDocumentType(event.target.value)}><option value="all">{copy.allDocuments}</option>{copy.paperDocumentTypes.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="text-xs font-semibold">{copy.paperSearch}<input className="field mt-1" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={copy.paperSearchPlaceholder} /></label>
      </div>

      {visibleItems.length ? <div className="mt-4 overflow-hidden rounded-2xl border border-blush-border bg-white">
        <ul className="divide-y divide-blush-border">{visibleItems.map((item) => {
          const subject = subjects.find((candidate) => candidate.code === item.subjectCode);
          const sessionLabel = onboarding.sessions.find((candidate) => candidate.id === item.session)?.label ?? item.session;
          return <li key={item.id} className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="min-w-0"><p className="text-xs font-medium text-burgundy/60">{subject?.name ?? copy.subjectUnknown} · {item.subjectCode} · {item.year} · {sessionLabel} · Paper {item.paper} · Variant {item.variant}</p><h2 className="mt-1 truncate font-semibold">{item.title}</h2>{item.topics.length ? <p className="mt-1 text-xs text-burgundy/60">{item.topics.join(" · ")}</p> : null}</div>
            <a className="btn btn-primary btn-sm w-fit shrink-0" href={item.source_url} target="_blank" rel="noopener noreferrer">{copy.openExternalPdf}<span aria-hidden="true">↗</span></a>
          </li>;
        })}</ul>
      </div> : <div className="mt-4 rounded-2xl border border-blush-border bg-white p-6 sm:p-8">
        <p className="font-semibold">{copy.noExternalPapers}</p>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-burgundy/70">{copy.externalPaperNote}</p>
      </div>}
      <p className="mt-3 text-xs leading-5 text-burgundy/60">{copy.externalLinkNote}</p>
    </section>
  );
}
