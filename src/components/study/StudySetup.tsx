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
  onRetry,
  onCancel,
}: {
  subjects: SetupSubject[];
  initial?: StudentPreferences | null;
  saving?: boolean;
  saveError?: string;
  onSave: (preferences: StudentPreferences) => void;
  onRetry?: () => void;
  onCancel?: () => void;
}) {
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected.length) {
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
      examDates: Object.fromEntries(selected.map((id) => [id, examDates[id] ?? ""]).filter(([, date]) => date)),
      targetGrades: Object.fromEntries(selected.map((id) => [id, targetGrades[id] ?? ""]).filter(([, grade]) => grade)),
      remindersEnabled,
      setupComplete: true,
    });
  }

  return (
    <main className="setup-shell setup-quick-shell">
      <section className="setup-card setup-quick-card" aria-labelledby="setup-title">
        <header className="setup-brand-row">
          <Logo className="setup-brand-logo" />
          {onCancel ? <button type="button" className="setup-cancel" onClick={onCancel}>{copy.cancel}</button> : <span className="setup-private">{copy.privateLabel}</span>}
        </header>

        <form className="setup-quick-form" onSubmit={submit}>
          <div className="setup-quick-heading">
            <div>
              <p className="eyebrow">A quick start · Cambridge IGCSE</p>
              <h1 id="setup-title" className="setup-title">{initial ? "Your study setup." : "Make this space yours."}</h1>
              <p className="setup-lede">Choose your subjects and save. The rest is ready when you are—nothing optional stands between you and your study space.</p>
            </div>
            <div className="setup-quick-glass" aria-hidden="true"><SetupGlassDetail /></div>
          </div>

          {saveError ? <div role="alert" className="setup-error"><p>{saveError}</p>{onRetry ? <button type="button" className="mt-2 text-sm font-semibold underline underline-offset-4" onClick={onRetry}>Retry connection</button> : null}</div> : null}

          <div className="setup-choice-row">
            <section className="setup-subject-choice" aria-labelledby="subject-choice-title">
              <div className="setup-section-head"><div><p className="setup-section-kicker">01 · Your courses</p><h2 id="subject-choice-title">Pick your Cambridge subjects</h2></div><span className="setup-count" aria-live="polite">{selected.length} selected</span></div>
              <fieldset className="mt-4">
                <legend className="sr-only">{copy.subjectSelectHint}</legend>
                <div className="setup-categories">
                  {categories.map((category) => {
                    const options = subjects.filter((subject) => subject.category === category.id);
                    if (!options.length) return null;
                    return <section key={category.id} className="setup-category" aria-labelledby={`category-${category.id}`}>
                      <h3 id={`category-${category.id}`} className="setup-category__title">{category.label}</h3>
                      <div className="setup-subject-grid">
                        {options.map((subject) => {
                          const checked = selected.includes(subject.id);
                          return <button key={subject.id} type="button" aria-pressed={checked} onClick={() => toggleSubject(subject.id)} className={`setup-subject${checked ? " setup-subject--selected" : ""}`}>
                            <span className="setup-subject__mark" aria-hidden="true">{checked ? "✓" : subject.code.slice(-2)}</span>
                            <span><strong>{subject.name}</strong><small>{subject.code}{subject.materialStatus === "sample" ? " · starter topics" : " · subject catalogue"}</small></span>
                          </button>;
                        })}
                      </div>
                    </section>;
                  })}
                </div>
              </fieldset>
              {error ? <p role="alert" className="setup-inline-error">{error}</p> : null}
            </section>

            <aside className="setup-plan-rail" aria-label="Exam plan">
              <div><p className="setup-section-kicker">02 · Your exam window</p><h2>Set the season</h2><p className="setup-plan-caption">You can fine-tune individual subjects later.</p></div>
              <label className="setup-field-label">{copy.sessionLabel}<select className="field mt-2" value={examSession} onChange={(event) => setExamSession(event.target.value as StudentPreferences["examSession"])}>{copy.sessions.map((session) => <option key={session.id} value={session.id}>{session.label}</option>)}</select></label>
              <label className="setup-field-label">{copy.yearLabel}<select className="field mt-2" value={examYear} onChange={(event) => setExamYear(Number(event.target.value))}>{copy.years.map((year) => <option key={year}>{year}</option>)}</select></label>
              <details className="setup-more-details">
                <summary>Personalise subjects <span>Optional</span></summary>
                <div className="setup-plan-list">
                  {selectedSubjects.length ? selectedSubjects.map((subject) => <article key={subject.id} className="setup-goal-row">
                    <div className="setup-goal-title"><span className="setup-subject__mark">{subject.code.slice(-2)}</span><span><strong>{subject.name}</strong><small>{subject.code}</small></span></div>
                    <label className="setup-field-label">Tier<select className="field mt-1" disabled={!subject.tiers.length} value={subject.tiers.length ? tiers[subject.id] : "Not applicable"} onChange={(event) => setTiers((current) => ({ ...current, [subject.id]: event.target.value as typeof tierValues[number] }))}>{(subject.tiers.length ? subject.tiers : ["Not applicable"]).map((tier) => <option key={tier}>{tier}</option>)}</select></label>
                    <label className="setup-field-label">Exam date<input className="field mt-1" type="date" value={examDates[subject.id] ?? ""} onChange={(event) => setExamDates((current) => ({ ...current, [subject.id]: event.target.value }))} /></label>
                    <label className="setup-field-label">Target grade<select className="field mt-1" value={targetGrades[subject.id] ?? ""} onChange={(event) => setTargetGrades((current) => ({ ...current, [subject.id]: event.target.value }))}>{copy.grades.map((grade) => <option key={grade || "skip"} value={grade}>{grade ? `Grade ${grade}` : copy.gradeNone}</option>)}</select></label>
                  </article>) : <p className="setup-plan-caption">Pick subjects first to set a tier, date or target grade.</p>}
                </div>
              </details>
              <label className="setup-reminder"><input type="checkbox" checked={remindersEnabled} onChange={(event) => setRemindersEnabled(event.target.checked)} /><span><strong>{copy.reminders}</strong><small>{copy.reminderNote}</small></span></label>
              <p className="setup-note">{copy.currentDataNote}</p>
              <button type="submit" className="btn btn-primary setup-save-button" disabled={saving}>{saving ? copy.saving : initial ? "Save changes" : "Open my study space"}<span aria-hidden="true">→</span></button>
              <p className="setup-secure-note">Private to your Google account · Change it any time</p>
            </aside>
          </div>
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
