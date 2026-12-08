"use client";

import { useState, type FormEvent } from "react";
import { Logo } from "@/components/ui/Logo";
import { onboarding as copy } from "@/content";
import type { StudentPreferences } from "@/lib/userData";

export type { StudentPreferences } from "@/lib/userData";

export type SetupSubject = {
  id: string;
  name: string;
  code: string;
  mark?: string;
};

export function StudySetup({
  subjects,
  initial,
  saving = false,
  saveError = "",
  onSave,
  onCancel,
}: {
  subjects: SetupSubject[];
  initial?: StudentPreferences | null;
    saving?: boolean;
    saveError?: string;
    onSave: (preferences: StudentPreferences) => void;
  onCancel?: () => void;
}) {
  const [step, setStep] = useState(1);
  const [board, setBoard] = useState(initial?.board ?? copy.boards[0].id);
  const [selected, setSelected] = useState<string[]>(initial?.subjects ?? []);
  const [examDates, setExamDates] = useState<Record<string, string>>(initial?.examDates ?? {});
  const [targetGrades, setTargetGrades] = useState<Record<string, string>>(initial?.targetGrades ?? {});
  const [error, setError] = useState("");
  const selectedSubjects = subjects.filter((subject) => selected.includes(subject.id));

  function toggleSubject(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    setError("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected.length) {
      setStep(1);
      setError(copy.emptySelection);
      return;
    }
    onSave({ board, subjects: selected, examDates, targetGrades, setupComplete: true });
  }

  return (
    <main className="setup-shell">
      <div className="setup-orbit setup-orbit--one" aria-hidden="true" />
      <div className="setup-orbit setup-orbit--two" aria-hidden="true" />
      <section className="setup-card" aria-labelledby="setup-title">
        <header className="setup-brand-row">
          <Logo className="w-[5.5rem]" />
          {onCancel ? <button type="button" className="setup-cancel" onClick={onCancel}>{copy.cancel}</button> : <span className="setup-private">{copy.privateLabel}</span>}
        </header>
        <div className="setup-progress" aria-label={`Step ${step} of 2`}>
          <span className={step >= 1 ? "setup-progress__active" : ""} />
          <span className={step >= 2 ? "setup-progress__active" : ""} />
        </div>
        <form onSubmit={submit}>
          {saveError ? <p role="alert" className="mb-5 rounded-xl border border-blush-border bg-blush p-3 text-sm leading-6">{saveError}</p> : null}
          {step === 1 ? <>
            <p className="eyebrow">{copy.eyebrow}</p>
            <h1 id="setup-title" className="setup-title">{copy.firstTitle}</h1>
            <p className="setup-lede">{copy.firstIntro}</p>
            <label className="setup-label" htmlFor="exam-board">{copy.boardLabel}</label>
            <select id="exam-board" className="field mt-2" value={board} onChange={(event) => setBoard(event.target.value)}>
              {copy.boards.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
            <p className="setup-note">{copy.boardNote}</p>
            <fieldset className="mt-6">
              <legend className="setup-label">{copy.subjectsLabel} <span className="setup-muted">{copy.selectHint}</span></legend>
              <div className="setup-subject-grid mt-3">
                {subjects.map((subject) => {
                  const checked = selected.includes(subject.id);
                  return <button key={subject.id} type="button" aria-pressed={checked} onClick={() => toggleSubject(subject.id)} className={`setup-subject${checked ? " setup-subject--selected" : ""}`}>
                    <span className="setup-subject__mark">{checked ? "✓" : subject.mark ?? subject.name.charAt(0)}</span>
                    <span><strong>{subject.name}</strong><small>{subject.code} · IGCSE</small></span>
                  </button>;
                })}
              </div>
            </fieldset>
            {error ? <p role="alert" className="mt-3 text-sm font-medium">{error}</p> : null}
            <button type="button" className="btn btn-primary mt-7 w-full" onClick={() => selected.length ? (setStep(2), setError("")) : setError(copy.emptySelection)}>{copy.next} <span aria-hidden="true">→</span></button>
          </> : <>
            <p className="eyebrow">{copy.secondEyebrow}</p>
            <h1 id="setup-title" className="setup-title">{copy.secondTitle}</h1>
            <p className="setup-lede">{copy.secondIntro}</p>
            <div className="setup-subject-goals">
              {selectedSubjects.map((subject) => <article key={subject.id} className="setup-goal-row">
                <div className="setup-goal-title"><span className="setup-subject__mark">{subject.mark ?? subject.name.charAt(0)}</span><span><strong>{subject.name}</strong><small>{subject.code}</small></span></div>
                <label className="setup-field-label">{copy.examDate}<input className="field mt-1" type="date" value={examDates[subject.id] ?? ""} onChange={(event) => setExamDates((current) => ({ ...current, [subject.id]: event.target.value }))} /></label>
                <label className="setup-field-label">{copy.targetGrade}<select className="field mt-1" value={targetGrades[subject.id] ?? ""} onChange={(event) => setTargetGrades((current) => ({ ...current, [subject.id]: event.target.value }))}>{copy.grades.map((grade) => <option key={grade || "skip"} value={grade}>{grade ? `Grade ${grade}` : copy.gradeNone}</option>)}</select></label>
              </article>)}
            </div>
            <p className="setup-note">{copy.currentDataNote}</p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
              <button type="button" className="btn btn-secondary sm:flex-1" onClick={() => setStep(1)}>{copy.back}</button>
              <button type="submit" className="btn btn-primary sm:flex-[1.5]" disabled={saving}>{saving ? copy.saving : copy.submit}<span aria-hidden="true">→</span></button>
            </div>
          </>}
        </form>
      </section>
    </main>
  );
}
