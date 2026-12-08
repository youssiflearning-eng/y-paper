"use client";

import { useState, type FormEvent } from "react";
import { Logo } from "@/components/ui/Logo";
import { onboarding as copy } from "@/content";
import catalog from "@/data/cambridge-subjects.json";
import type { StudentPreferences } from "@/lib/userData";

export type { StudentPreferences } from "@/lib/userData";

export type SetupSubject = {
  id: string;
  name: string;
  code: string;
  category: string;
  tiers: string[];
  materialStatus: string;
};

const categories = catalog.categories;
const tierValues = ["Core", "Extended", "Not applicable"] as const;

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
  const [selected, setSelected] = useState<string[]>(initial?.subjects ?? []);
  const [tiers, setTiers] = useState<Record<string, "Core" | "Extended" | "Not applicable">>(() => Object.fromEntries(
    subjects.map((subject) => [subject.id, initial?.tiers?.[subject.id] ?? subject.tiers[0] ?? "Not applicable"]),
  ) as Record<string, "Core" | "Extended" | "Not applicable">);
  const [examSession, setExamSession] = useState<StudentPreferences["examSession"]>(initial?.examSession ?? "may-june");
  const [examYear, setExamYear] = useState(initial?.examYear ?? new Date().getFullYear());
  const [examDates, setExamDates] = useState<Record<string, string>>(initial?.examDates ?? {});
  const [targetGrades, setTargetGrades] = useState<Record<string, string>>(initial?.targetGrades ?? {});
  const [remindersEnabled, setRemindersEnabled] = useState(initial?.remindersEnabled ?? false);
  const [error, setError] = useState("");
  const selectedSubjects = subjects.filter((subject) => selected.includes(subject.id));

  function toggleSubject(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    const subject = subjects.find((item) => item.id === id);
    if (subject) setTiers((current) => ({ ...current, [id]: current[id] ?? subject.tiers[0] ?? "Not applicable" }));
    setError("");
  }

  function advance() {
    if (step === 1 && !selected.length) {
      setError(copy.emptySelection);
      return;
    }
    setError("");
    setStep((current) => Math.min(3, current + 1));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected.length) {
      setStep(1);
      setError(copy.emptySelection);
      return;
    }
    const selectedTiers = Object.fromEntries(selectedSubjects.map((subject) => [
      subject.id,
      (subject.tiers.length ? tiers[subject.id] : "Not applicable") as StudentPreferences["tiers"][string],
    ]));
    onSave({
      board: "cambridge",
      level: "igcse",
      subjects: selected,
      tiers: selectedTiers,
      examSession,
      examYear,
      examDates,
      targetGrades,
      remindersEnabled,
      setupComplete: true,
    });
  }

  return (
    <main className="setup-shell">
      <div className="setup-orbit setup-orbit--one" aria-hidden="true" />
      <div className="setup-orbit setup-orbit--two" aria-hidden="true" />
      <section className="setup-card" aria-labelledby="setup-title">
        <header className="setup-brand-row">
          <Logo className="setup-brand-logo" />
          {onCancel ? <button type="button" className="setup-cancel" onClick={onCancel}>{copy.cancel}</button> : <span className="setup-private">{copy.privateLabel}</span>}
        </header>
        <div className="setup-progress-row">
          <div className="setup-progress" role="progressbar" aria-label={copy.setupProgress} aria-valuemin={1} aria-valuemax={3} aria-valuenow={step}>
            {[1, 2, 3].map((number) => <span key={number} className={step >= number ? "setup-progress__active" : ""} />)}
          </div>
          <span className="setup-step-count">{copy.stepLabel} {step} <i>/ 3</i></span>
          <SetupGlassDetail />
        </div>
        <form onSubmit={submit}>
          {saveError ? <p role="alert" className="mb-5 rounded-xl border border-blush-border bg-blush p-3 text-sm leading-6">{saveError}</p> : null}
          {step === 1 ? <>
            <p className="eyebrow">{copy.eyebrow} · {copy.stepLabel} 1</p>
            <h1 id="setup-title" className="setup-title">{copy.firstTitle}</h1>
            <p className="setup-lede">{copy.firstIntro}</p>
            <div className="setup-board-level mt-5"><span><small>Board</small><strong>{copy.boardLabel}</strong></span><span><small>Level</small><strong>{copy.levelLabel}</strong></span></div>
            <div className="setup-selection-summary" aria-live="polite"><span><i aria-hidden="true">✳</i><span><strong>{copy.selectionSummary}</strong><small>{copy.selectionTip}</small></span></span><strong>{selected.length} {selected.length === 1 ? "subject" : "subjects"} {copy.selectedSubjectCount}</strong></div>
            <fieldset className="mt-6">
              <legend className="setup-label">{copy.subjectSelectHint}</legend>
              <div className="setup-categories mt-3">
                {categories.map((category) => {
                  const options = subjects.filter((subject) => subject.category === category.id);
                  if (!options.length) return null;
                  return <section key={category.id} className="setup-category" aria-labelledby={`category-${category.id}`}>
                    <h2 id={`category-${category.id}`} className="setup-category__title">{category.label}</h2>
                    <div className="setup-subject-grid">
                      {options.map((subject) => {
                        const checked = selected.includes(subject.id);
                        return <button key={subject.id} type="button" aria-pressed={checked} onClick={() => toggleSubject(subject.id)} className={`setup-subject${checked ? " setup-subject--selected" : ""}`}>
                          <span className="setup-subject__mark">{checked ? "✓" : subject.code.slice(-2)}</span>
                          <span><strong>{subject.name}</strong><small>{subject.code}{subject.materialStatus === "sample" ? " · sample materials" : " · catalogue"}</small></span>
                        </button>;
                      })}
                    </div>
                  </section>;
                })}
              </div>
            </fieldset>
            {error ? <p role="alert" className="mt-3 text-sm font-medium">{error}</p> : null}
            <button type="button" className="btn btn-primary mt-7 w-full" onClick={advance}>{copy.nextToTiers}<span aria-hidden="true">→</span></button>
          </> : null}

          {step === 2 ? <>
            <p className="eyebrow">{copy.secondEyebrow} · {copy.stepLabel} 2</p>
            <h1 id="setup-title" className="setup-title">{copy.secondTitle}</h1>
            <p className="setup-lede">{copy.secondIntro}</p>
            <div className="setup-subject-goals mt-6">
              {selectedSubjects.map((subject) => <article key={subject.id} className="setup-tier-row">
                <div><strong>{subject.name}</strong><small>{subject.code}</small></div>
                <label className="setup-field-label">Tier<select className="field mt-1" disabled={!subject.tiers.length} value={subject.tiers.length ? tiers[subject.id] : "Not applicable"} onChange={(event) => setTiers((current) => ({ ...current, [subject.id]: event.target.value as typeof tierValues[number] }))}>
                  {(subject.tiers.length ? subject.tiers : ["Not applicable"]).map((tier) => <option key={tier}>{tier}</option>)}
                </select></label>
              </article>)}
            </div>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row"><button type="button" className="btn btn-secondary sm:flex-1" onClick={() => setStep(1)}>{copy.back}</button><button type="button" className="btn btn-primary sm:flex-[1.5]" onClick={advance}>{copy.nextToPlan}<span aria-hidden="true">→</span></button></div>
          </> : null}

          {step === 3 ? <>
            <p className="eyebrow">{copy.thirdEyebrow} · {copy.stepLabel} 3</p>
            <h1 id="setup-title" className="setup-title">{copy.thirdTitle}</h1>
            <p className="setup-lede">{copy.thirdIntro}</p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="setup-field-label">{copy.sessionLabel}<select className="field mt-1" value={examSession} onChange={(event) => setExamSession(event.target.value as StudentPreferences["examSession"])}>{copy.sessions.map((session) => <option key={session.id} value={session.id}>{session.label}</option>)}</select></label>
              <label className="setup-field-label">{copy.yearLabel}<select className="field mt-1" value={examYear} onChange={(event) => setExamYear(Number(event.target.value))}>{copy.years.map((year) => <option key={year}>{year}</option>)}</select></label>
            </div>
            <div className="setup-subject-goals mt-5">
              {selectedSubjects.map((subject) => <article key={subject.id} className="setup-goal-row">
                <div className="setup-goal-title"><span className="setup-subject__mark">{subject.code.slice(-2)}</span><span><strong>{subject.name}</strong><small>{subject.code} · {tiers[subject.id]}</small></span></div>
                <label className="setup-field-label">{copy.examDate}<input className="field mt-1" type="date" value={examDates[subject.id] ?? ""} onChange={(event) => setExamDates((current) => ({ ...current, [subject.id]: event.target.value }))} /></label>
                <label className="setup-field-label">{copy.targetGrade}<select className="field mt-1" value={targetGrades[subject.id] ?? ""} onChange={(event) => setTargetGrades((current) => ({ ...current, [subject.id]: event.target.value }))}>{copy.grades.map((grade) => <option key={grade || "skip"} value={grade}>{grade ? `Grade ${grade}` : copy.gradeNone}</option>)}</select></label>
              </article>)}
            </div>
            <label className="setup-reminder mt-5"><input type="checkbox" checked={remindersEnabled} onChange={(event) => setRemindersEnabled(event.target.checked)} /><span><strong>{copy.reminders}</strong><small>{copy.reminderNote}</small></span></label>
            <p className="setup-note">{copy.currentDataNote}</p>
            {error ? <p role="alert" className="mt-3 text-sm font-medium">{error}</p> : null}
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row"><button type="button" className="btn btn-secondary sm:flex-1" onClick={() => setStep(2)}>{copy.back}</button><button type="submit" className="btn btn-primary sm:flex-[1.5]" disabled={saving}>{saving ? copy.saving : copy.submit}<span aria-hidden="true">→</span></button></div>
          </> : null}
        </form>
      </section>
    </main>
  );
}

function SetupGlassDetail() {
  return (
    <svg className="setup-glass-detail" viewBox="0 0 120 120" aria-hidden="true">
      <defs>
        <clipPath id="setup-glass-clip"><circle cx="52" cy="52" r="39" /></clipPath>
        <filter id="setup-glass-warp" x="0" y="0" width="120" height="120" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency=".018 .03" numOctaves="1" seed="7" result="water" />
          <feDisplacementMap in="SourceGraphic" in2="water" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
      <g clipPath="url(#setup-glass-clip)">
        <circle cx="52" cy="52" r="39" fill="#fff" fillOpacity=".08" />
        <g filter="url(#setup-glass-warp)">
          <path d="M12 42c18-13 38-13 58 0s35 13 52 0M12 53c18-13 38-13 58 0s35 13 52 0" fill="none" stroke="#5D022A" strokeOpacity=".42" strokeWidth="1.5" />
          <path d="M12 47c18-13 38-13 58 0s35 13 52 0" fill="none" stroke="#fff" strokeOpacity=".92" strokeWidth="2" />
        </g>
        <path d="M27 25c7-7 16-11 27-12" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M76 76c-6 8-14 13-24 15" fill="none" stroke="#5D022A" strokeOpacity=".6" strokeWidth="1.5" strokeLinecap="round" />
      </g>
      <circle cx="52" cy="52" r="39" fill="none" stroke="#fff" strokeWidth="2" />
      <circle cx="52" cy="52" r="42" fill="none" stroke="#5D022A" strokeOpacity=".5" strokeWidth="1" />
    </svg>
  );
}
