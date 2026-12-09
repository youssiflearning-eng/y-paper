"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Bookmark, ExternalLink, Search } from "lucide-react";
import { materialDomain, type Subject } from "@/lib/catalog";
import { papersForCode, type IndexedPaper } from "@/lib/papers";
import type { StudyRecord, useStudyRecords } from "@/lib/studyStore";
import { LocalPapers } from "@/components/study/LocalPapers";
import { Sheet } from "@/components/ui/Sheet";
import { useSearchFocus } from "@/lib/searchFocus";
import type { SearchTarget } from "@/lib/search";

type Store = ReturnType<typeof useStudyRecords>;
export function PaperLibrary({ subjects, owner, store, examYear, onTimedPaper, searchTarget }: {
  subjects: Subject[];
  owner: string;
  store: Store;
  examYear: number;
  onTimedPaper: (paper: IndexedPaper, subject: Subject) => void;
  searchTarget?: SearchTarget | null;
}) {
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState(searchTarget?.subjectId ?? subjects[0]?.id ?? "");
  const [recording, setRecording] = useState<IndexedPaper | null>(null);
  const [pendingBookmark, setPendingBookmark] = useState<StudyRecord | null>(null);
  const [notice, setNotice] = useState("");
  const pendingTimer = useRef<number | null>(null);
  const visible = useMemo(() => subjects.filter(s => `${s.name} ${s.code}`.toLowerCase().includes(query.toLowerCase().trim())), [subjects, query]);
  const active = visible.find(s => s.id === chosen) ?? visible[0];
  const indexed = active ? papersForCode(active.code) : [];
  const bookmarks = store.records.filter(item => item.kind === "bookmark");
  const attempts = store.records.filter(item => item.kind === "paperAttempt");
  useEffect(()=>{if(searchTarget?.subjectId){setQuery("");setChosen(searchTarget.subjectId);}},[searchTarget]);
  useSearchFocus(searchTarget?.itemId, !!searchTarget && active?.id===searchTarget.subjectId, indexed.length);

  // A pending removal is committed even if the student leaves the view.
  const pendingRef = useRef(pendingBookmark);
  pendingRef.current = pendingBookmark;
  const removeRef = useRef(store.remove);
  removeRef.current = store.remove;
  useEffect(() => () => {
    if (pendingTimer.current) window.clearTimeout(pendingTimer.current);
    if (pendingRef.current) void removeRef.current(pendingRef.current);
  }, []);

  function toggleBookmark(paper: IndexedPaper) {
    const existing = bookmarks.find(item => item.data.ref === paper.id);
    if (existing && existing.key !== pendingBookmark?.key) {
      if (pendingBookmark) {
        if (pendingTimer.current) window.clearTimeout(pendingTimer.current);
        void store.remove(pendingBookmark);
      }
      setPendingBookmark(existing);
      pendingTimer.current = window.setTimeout(() => {
        void store.remove(existing);
        setPendingBookmark(null);
      }, 8000);
    } else if (existing) {
      if (pendingTimer.current) window.clearTimeout(pendingTimer.current);
      setPendingBookmark(null);
    } else {
      void store.put("bookmark", { kind: "paper", ref: paper.id, subject: active?.id, title: `${paper.subjectCode}/${paper.component} · ${paper.session} ${paper.year}`, createdAt: new Date().toISOString() })
        .catch(() => setNotice("Could not save the bookmark on this device."));
    }
  }

  return <section className="v3-paper-page">
    <div className="v3-page-heading"><p className="v3-kicker">THE PAPER LIBRARY</p><h1>Find your past papers.</h1><p>Open question papers and mark schemes at their original source. Cambridge publishes a selection, not its full archive.</p></div>
    <label className="catalog-search v3-paper-search"><Search size={20}/><span className="sr-only">Search your subjects</span><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your subjects or code"/></label>
    {visible.length ? <>
      <div className="v3-paper-subject-tabs" role="group" aria-label="Choose a subject">{visible.map(subject => <button className={`v3-choice${subject.id === active?.id ? " is-selected" : ""}`} type="button" aria-pressed={subject.id === active?.id} key={subject.id} onClick={() => setChosen(subject.id)}>{subject.name} · <bdi>{subject.code}</bdi></button>)}</div>
      {active ? <article className="v3-panel v3-indexed-paper-list">
        <div className="v3-paper-subject-heading" data-search-id={`subject:${active.id}`} tabIndex={-1}><div><span className="v3-subject-code">{active.code} · CAMBRIDGE IGCSE</span><h2>{active.name}</h2><p className="v3-muted">{indexed.length ? `${indexed.length} question-paper and mark-scheme pairs indexed from the official subject page.` : "No individual papers indexed here yet."}</p></div><a className="v3-button v3-button--secondary" href={active.past_papers_page} target="_blank" rel="noopener noreferrer">All official papers <ExternalLink size={16}/></a></div>
        <p className="v3-paper-source">{materialDomain(active.past_papers_page)} · opens on another site · subject page last checked {active.verified_at}</p>
        {pendingBookmark ? <div className="v3-undo" role="status">Bookmark removed. <button type="button" onClick={() => { if (pendingTimer.current) window.clearTimeout(pendingTimer.current); setPendingBookmark(null); }}>Undo</button></div> : null}
        {notice ? <p className="v3-tool-message" role="status">{notice}</p> : null}
        {indexed.length ? ["past paper", "specimen"].map(kind => {
          const group = indexed.filter(p => p.kind === kind);
          if (!group.length) return null;
          return <details className="v3-paper-session" key={kind} open={kind === "past paper" || group.some(paper=>paper.id===searchTarget?.paperId) ? true : undefined}><summary>{kind === "past paper" ? "May / June 2024" : "Specimen papers"} <span>{group.length} papers</span></summary><ul className="v3-paper-component-list">{group.map(paper => {
            const bookmarked = bookmarks.some(item => item.data.ref === paper.id && item.key !== pendingBookmark?.key);
            const count = attempts.filter(item => item.data.paperId === paper.id).length;
            const differs = paper.syllabusYears && !paper.syllabusYears.includes(String(examYear)) && !(examYear >= 2023 && examYear <= 2025 && paper.syllabusYears === "2023–2025");
            return <li key={paper.id} className="v3-paper-component" data-search-id={`paper:${paper.id}`} tabIndex={-1}><div className="v3-paper-component-title"><div><h3><bdi>{paper.subjectCode}/{paper.component}</bdi>{paper.kind === "specimen" ? ` · ${paper.year} specimen` : ""}</h3><p className="v3-muted">{paper.durationMinutes ? `${paper.durationMinutes} minutes` : "Duration not verified"}{paper.maxMarks ? ` · ${paper.maxMarks} marks` : ""}{count ? ` · ${count} ${count === 1 ? "attempt" : "attempts"} logged` : ""}</p>{differs ? <p className="v3-syllabus-warning">This paper is from the {paper.syllabusYears} syllabus. Check it against your exam syllabus.</p> : null}</div><button type="button" className="v3-icon-button" aria-label={`${bookmarked ? "Remove bookmark for" : "Bookmark"} ${paper.subjectCode}/${paper.component}`} aria-pressed={bookmarked} onClick={() => toggleBookmark(paper)}><Bookmark size={19} fill={bookmarked ? "currentColor" : "none"}/></button></div><div className="v3-paper-component-actions"><a className="v3-button v3-button--secondary" href={paper.questionUrl} target="_blank" rel="noopener noreferrer">Question paper <ExternalLink size={15}/></a><a className="v3-button v3-button--secondary" href={paper.markSchemeUrl} target="_blank" rel="noopener noreferrer">Mark scheme <ExternalLink size={15}/></a>{paper.insertUrl ? <a className="v3-text-button" href={paper.insertUrl} target="_blank" rel="noopener noreferrer">Insert <ExternalLink size={15}/></a> : null}<button className="v3-text-button" type="button" onClick={() => setRecording(paper)}>I did this</button>{paper.durationMinutes ? <button className="v3-text-button" type="button" onClick={() => onTimedPaper(paper, active)}>Timed paper</button> : null}</div><small>{paper.sourceHost} · links listed on the official page {paper.listedAt}</small></li>;
          })}</ul></details>;
        }) : <div className="v3-paper-empty"><p>{active.past_papers_published.startsWith("no") ? "Cambridge has not published papers for this syllabus yet." : "You can still visit the official subject page for the materials it lists."}</p></div>}
      </article> : null}
    </> : <div className="v3-panel v3-empty"><strong>No matching subjects.</strong><p>Try a different name or code, or add a subject in your setup.</p></div>}
    <p className="v3-library-note">Papers are hosted and controlled by their source. y-Paper does not copy or host Cambridge papers.</p>
    <LocalPapers subjects={subjects} owner={owner}/>
    {recording && active ? <RecordPaper paper={recording} subject={active} store={store} onClose={() => setRecording(null)}/> : null}
  </section>;
}

function RecordPaper({ paper, subject, store, onClose }: {paper:IndexedPaper;subject:Subject;store:Store;onClose:()=>void}) {
  const [score, setScore] = useState("");
  const [total, setTotal] = useState(paper.maxMarks?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (score !== "" && (total === "" || Number(total) <= 0 || Number(score) < 0 || Number(score) > Number(total))) { setError("Enter a valid mark and maximum, or leave both blank."); return; }
    setBusy(true);
    try {
      await store.put("paperAttempt", { paperId:paper.id, subject:subject.id, subjectCode:subject.code, marks:score === "" ? null : Number(score), total:score === "" ? null : Number(total), completedAt:new Date().toISOString() });
      onClose();
    } catch { setError("This attempt could not be saved. Your entries are still here."); setBusy(false); }
  }
  return <Sheet title={`Log ${paper.subjectCode}/${paper.component}`} onClose={onClose}><form className="v3-tool-form" onSubmit={event => void save(event)}><p className="v3-muted">You can record the paper without a mark, or enter your own mark after checking the scheme.</p><div className="v3-form-grid"><label className="v3-label">Your mark (optional)<input className="v3-input" type="number" min="0" step="1" value={score} onChange={event => setScore(event.target.value)}/></label><label className="v3-label">Marks available<input className="v3-input" type="number" min="1" step="1" value={total} onChange={event => setTotal(event.target.value)}/></label></div>{error ? <p className="v3-inline-error" role="alert">{error}</p> : null}<button className="v3-button v3-button--primary" disabled={busy} type="submit">{busy ? "Saving…" : "Save attempt"}</button></form></Sheet>;
}
