"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import data from "@/data/app-preview.json";
import { studyApp as copy } from "@/content";
import { signInWithGoogle, signOutUser, useAuthSession } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase";
import {
  addStudyNote,
  deleteStudyNote,
  ensureUserDoc,
  recordAttempt,
  setTopicCompleted,
  subscribeRecentAttempts,
  subscribeStudyNotes,
  subscribeTopicProgress,
  type Attempt,
  type StudyNote,
  type TopicProgress,
} from "@/lib/userData";

type View = "dashboard" | "topics" | "practice" | "notebook";
type Subject = (typeof data.subjects)[number];
type Topic = { name: string; done: number; total: number };
type CloudState = "connecting" | "ready" | "saving" | "error";

const subjects = data.subjects as Subject[];
const topicsBySubject = data.topics as unknown as Record<string, Topic[]>;
const timedQuestion = data.timed;
const navItems = copy.nav as ReadonlyArray<{ id: View; label: string }>;

function friendlyError(error: unknown) {
  const code = (error as { code?: string } | null)?.code;
  if (code === "permission-denied") return "permission";
  if (code === "unavailable" || code === "network-request-failed") return "network";
  return "generic";
}

function formatDate(value: Attempt["createdAt"] | StudyNote["createdAt"]) {
  if (!value) return "";
  return value.toDate().toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export function StudyApp() {
  const { user, loading } = useAuthSession();
  const [view, setView] = useState<View>("dashboard");
  const [subjectId, setSubjectId] = useState(subjects[0].id);
  const [topicFilter, setTopicFilter] = useState(subjects[0].id);
  const [topicProgress, setTopicProgress] = useState<TopicProgress[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [cloudState, setCloudState] = useState<CloudState>("connecting");
  const [cloudError, setCloudError] = useState<"permission" | "network" | "generic">("generic");
  const [signInBusy, setSignInBusy] = useState(false);
  const [signInError, setSignInError] = useState(false);
  const [actionError, setActionError] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [score, setScore] = useState<number | null>(null);
  const [showSampleAnswer, setShowSampleAnswer] = useState(false);
  const [noteSubject, setNoteSubject] = useState(subjects[0].id);
  const [noteTopic, setNoteTopic] = useState(topicsBySubject[subjects[0].id]?.[0]?.name ?? "");
  const [noteText, setNoteText] = useState("");
  const [deletingNote, setDeletingNote] = useState<string | null>(null);

  const subject = subjects.find((item) => item.id === subjectId) ?? subjects[0];
  const filteredSubject = subjects.find((item) => item.id === topicFilter) ?? subjects[0];
  const filteredTopics = topicsBySubject[filteredSubject.id] ?? [];
  const completedIds = useMemo(
    () => new Set(topicProgress.filter((item) => item.completed).map((item) => item.id)),
    [topicProgress],
  );

  useEffect(() => {
    if (!user) {
      setTopicProgress([]);
      setAttempts([]);
      setNotes([]);
      setCloudState("connecting");
      return;
    }

    let active = true;
    const unsubscribers: Array<() => void> = [];
    setCloudState("connecting");
    setActionError(false);

    void ensureUserDoc(user.uid, {
      displayName: user.displayName,
      email: user.email,
      photoURL: user.photoURL,
    }).then(() => {
      if (!active) return;
      setCloudState("ready");
      const onError = (error: Error) => {
        console.error("Y-Paper cloud sync error", error);
        if (active) {
          setCloudError(friendlyError(error));
          setCloudState("error");
        }
      };
      unsubscribers.push(
        subscribeTopicProgress(user.uid, setTopicProgress, onError),
        subscribeRecentAttempts(user.uid, setAttempts, onError),
        subscribeStudyNotes(user.uid, setNotes, onError),
      );
    }).catch((error: unknown) => {
      console.error("Y-Paper profile setup error", error);
      if (active) {
        setCloudError(friendlyError(error));
        setCloudState("error");
      }
    });

    return () => {
      active = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [user]);

  useEffect(() => {
    const firstTopic = topicsBySubject[noteSubject]?.[0]?.name ?? "";
    setNoteTopic((current) => (topicsBySubject[noteSubject]?.some((topic) => topic.name === current) ? current : firstTopic));
  }, [noteSubject]);

  async function runCloudAction(action: () => Promise<void>, successMessage = ""): Promise<boolean> {
    setActionError(false);
    setSaveNotice("");
    setCloudState("saving");
    try {
      await action();
      setCloudState("ready");
      setSaveNotice(successMessage);
      return true;
    } catch (error) {
      console.error("Y-Paper save error", error);
      setCloudError(friendlyError(error));
      setCloudState("error");
      setActionError(true);
      return false;
    }
  }

  async function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !noteText.trim()) return;
    const text = noteText.trim();
    const saved = await runCloudAction(() => addStudyNote(user.uid, { subject: noteSubject, topic: noteTopic, text }));
    if (saved) setNoteText("");
  }

  const cloudStatusText = cloudState === "connecting"
    ? copy.syncConnecting
    : cloudState === "saving"
      ? copy.syncPending
      : cloudState === "error"
        ? copy.syncErrorTitle
        : copy.syncLive;

  if (loading) {
    return (
      <main className="wrap flex min-h-dvh items-center justify-center py-12">
        <p className="text-sm text-burgundy/70" role="status">{copy.loading}</p>
      </main>
    );
  }

  if (!isFirebaseConfigured) {
    return (
      <main className="wrap flex min-h-dvh items-center justify-center py-12">
        <section className="sheet sheet--plain w-full max-w-xl p-8 text-center sm:p-10">
          <h1 className="display text-3xl">{copy.brand}</h1>
          <p className="mt-4 text-sm leading-6 text-burgundy/70">{copy.configMissing}</p>
          <Link href="/" className="btn btn-secondary mt-6">{copy.backToSite}</Link>
        </section>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-blush px-4 py-10">
        <section className="sheet sheet--plain w-full max-w-xl p-8 text-center sm:p-12">
          <Link href="/" className="text-sm font-semibold text-burgundy underline underline-offset-4">{copy.backToSite}</Link>
          <h1 className="display mt-7 text-4xl leading-tight sm:text-5xl">{copy.signInTitle}</h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-burgundy/70">{copy.signInBody}</p>
          <button
            type="button"
            className="btn btn-primary mt-7"
            disabled={signInBusy}
            onClick={async () => {
              setSignInBusy(true);
              setSignInError(false);
              try {
                await signInWithGoogle();
              } catch (error) {
                console.error("Google sign-in error", error);
                setSignInError(true);
              } finally {
                setSignInBusy(false);
              }
            }}
          >
            <GoogleMark />
            {signInBusy ? copy.syncConnecting : copy.signInCta}
          </button>
          {signInError ? <p className="mt-3 text-sm font-medium" role="alert">{copy.error}</p> : null}
          <p className="mt-5 text-xs text-burgundy/70">{copy.signInPrivacy}</p>
        </section>
      </main>
    );
  }

  const totalTopics = subjects.reduce((sum, item) => sum + (topicsBySubject[item.id]?.length ?? 0), 0);
  const finishedCount = topicProgress.filter((item) => item.completed).length;
  const totalPercent = totalTopics > 0 ? Math.round((finishedCount / totalTopics) * 100) : 0;

  return (
    <div className="min-h-dvh bg-blush pb-24 md:pb-8">
      <header className="border-b border-blush-border bg-white">
        <div className="wrap flex flex-wrap items-center justify-between gap-3 py-3">
          <Link href="/" className="text-lg font-semibold tracking-tight">{copy.brand}</Link>
          <div className="flex items-center gap-3">
            <span className="hidden max-w-48 truncate text-sm text-burgundy/70 sm:inline" title={`${copy.signedInAs} ${user.displayName ?? user.email ?? ""}`}>
              {user.displayName ?? user.email}
            </span>
            <button type="button" onClick={() => void signOutUser()} className="btn btn-secondary btn-sm">{copy.signOut}</button>
          </div>
        </div>
      </header>

      <nav aria-label={copy.navLabel} className="wrap sticky top-0 z-20 hidden gap-2 border-b border-blush-border bg-blush/95 py-3 backdrop-blur-sm md:flex">
        {navItems.map((item) => (
          <button key={item.id} type="button" onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined} className={`tab${view === item.id ? " tab--active" : ""}`}>
            {item.label}
          </button>
        ))}
        <span className="ml-auto flex items-center gap-2 px-2 text-xs font-medium text-burgundy/70" role="status">
          <span className={`size-2 rounded-full ${cloudState === "error" ? "bg-burgundy" : "bg-burgundy/70"}`} aria-hidden="true" />
          {cloudStatusText}
        </span>
      </nav>

      <main className="wrap py-6 sm:py-8">
        {cloudState === "error" ? (
          <section className="sheet sheet--plain mb-5 border-l-4 border-l-burgundy p-4" role="alert">
            <h2 className="font-semibold">{copy.syncErrorTitle}</h2>
            <p className="mt-1 text-sm leading-6 text-burgundy/70">{cloudError === "permission" ? copy.syncPermissionHelp : cloudError === "network" ? copy.syncNetworkHelp : copy.syncErrorBody}</p>
          </section>
        ) : null}
        {actionError ? <p className="mb-4 text-sm font-medium" role="alert">{copy.error}</p> : null}
        {saveNotice ? <p className="mb-4 text-sm font-medium text-burgundy" role="status">{saveNotice}</p> : null}

        {view === "dashboard" ? (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="font-hand text-2xl leading-none text-burgundy">{copy.welcome}, {user.displayName?.split(" ")[0] ?? ""}</p>
                <h1 className="display mt-2 text-3xl sm:text-4xl">{copy.dashboardTitle}</h1>
                <p className="mt-2 max-w-2xl text-sm text-burgundy/70">{copy.dashboardSub}</p>
              </div>
              <div className="sheet sheet--plain flex items-center gap-3 px-4 py-3">
                <span className="text-2xl font-semibold tabular-nums">{totalPercent}%</span>
                <span className="max-w-28 text-xs text-burgundy/70">{finishedCount} / {totalTopics} {copy.progress}</span>
              </div>
            </div>

            <section className="mt-7" aria-labelledby="subjects-heading">
              <h2 id="subjects-heading" className="text-lg font-semibold">{copy.subjectsTitle}</h2>
              <ul className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {subjects.map((item) => {
                  const list = topicsBySubject[item.id] ?? [];
                  const done = list.filter((topic) => completedIds.has(topicKey(item.id, topic.name))).length;
                  const percent = list.length ? Math.round((done / list.length) * 100) : 0;
                  return (
                    <li key={item.id} className="sheet sheet--plain p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div><h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-xs text-burgundy/70">{item.code}</p></div>
                        <span className="chip chip--outline">{done}/{list.length}</span>
                      </div>
                      <div className="mt-4 h-2 overflow-hidden rounded-full border border-blush-border bg-blush" role="progressbar" aria-label={`${item.name} ${copy.progress}`} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-full rounded-full bg-burgundy" style={{ width: `${percent}%` }} />
                      </div>
                      <p className="mt-2 text-xs text-burgundy/70">{percent}% {copy.completed}</p>
                      <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => { setTopicFilter(item.id); setView("topics"); }}>{copy.openTopics}</button>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className="mt-7" aria-labelledby="recent-heading">
              <h2 id="recent-heading" className="text-lg font-semibold">{copy.recentTitle}</h2>
              <div className="sheet sheet--plain mt-3 overflow-hidden">
                {attempts.length ? <ul>{attempts.slice(0, 5).map((attempt) => <li key={attempt.id} className="flex items-center justify-between gap-3 border-b border-blush-border px-5 py-3 last:border-0"><span className="text-sm font-medium">{attempt.subject} · {attempt.topic}</span><span className="text-sm tabular-nums">{attempt.score}/{attempt.total} · {formatDate(attempt.createdAt)}</span></li>)}</ul> : <p className="px-5 py-4 text-sm text-burgundy/70">{copy.recentEmpty}</p>}
              </div>
            </section>
          </div>
        ) : null}

        {view === "topics" ? (
          <section aria-labelledby="topics-heading">
            <h1 id="topics-heading" className="display text-3xl sm:text-4xl">{copy.topicTitle}</h1>
            <p className="mt-2 text-sm text-burgundy/70">{copy.topicSub}</p>
            <div role="group" aria-label={copy.allSubjects} className="mt-5 flex flex-wrap gap-2">
              {subjects.map((item) => <button key={item.id} type="button" className={`tab${topicFilter === item.id ? " tab--active" : ""}`} aria-pressed={topicFilter === item.id} onClick={() => setTopicFilter(item.id)}>{item.name}</button>)}
            </div>
            <div className="sheet mt-5 overflow-hidden">
              <ul>{filteredTopics.map((topic) => {
                const completed = completedIds.has(topicKey(filteredSubject.id, topic.name));
                return <li key={topic.name} className="flex flex-wrap items-center justify-between gap-3 border-b border-blush-border py-4 pr-4 pl-12 last:border-0 sm:pl-14 sm:pr-5">
                  <div className="min-w-0"><h2 className="font-medium">{topic.name}</h2><p className="mt-1 text-xs text-burgundy/70">{completed ? copy.completed : `${topic.total} ${copy.sampleQuestions}`}</p></div>
                  <button type="button" disabled={cloudState === "connecting" || cloudState === "saving"} className={`btn btn-sm ${completed ? "btn-secondary" : "btn-primary"}`} aria-pressed={completed} onClick={() => void runCloudAction(() => setTopicCompleted(user.uid, filteredSubject.id, topic.name, !completed))}>{completed ? copy.markNotRevised : copy.markRevised}</button>
                </li>;
              })}</ul>
            </div>
          </section>
        ) : null}

        {view === "practice" ? (
          <section aria-labelledby="practice-heading" className="mx-auto max-w-3xl">
            <h1 id="practice-heading" className="display text-3xl sm:text-4xl">{copy.practiceTitle}</h1>
            <p className="mt-2 text-sm text-burgundy/70">{copy.practiceSub}</p>
            <article className="sheet mt-5 py-5 pr-5 pl-12 sm:py-7 sm:pr-7 sm:pl-14">
              <span className="chip chip--outline">{copy.sampleQuestion}</span>
              <p className="mt-4 text-sm leading-7">{timedQuestion.question}</p>
              <button type="button" className="btn btn-secondary btn-sm mt-4" aria-expanded={showSampleAnswer} onClick={() => setShowSampleAnswer((open) => !open)}>{showSampleAnswer ? copy.hideSampleAnswer : copy.revealSampleAnswer}</button>
              {showSampleAnswer ? <p className="mt-3 rounded-[10px] border border-blush-border bg-blush px-4 py-3 font-hand text-xl">{timedQuestion.sampleAnswer}</p> : null}
              <fieldset className="mt-6 border-t border-blush-border pt-5" disabled={cloudState === "connecting" || cloudState === "saving"}>
                <legend className="text-sm font-semibold">{copy.rateAttempt}</legend>
                <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={copy.rateAttempt}>
                  {[0, 1, 2, 3, 4].map((value) => <button key={value} type="button" aria-pressed={score === value} onClick={() => setScore(value)} className={`tab${score === value ? " tab--active" : ""}`}>{value}/4</button>)}
                </div>
                <button type="button" className="btn btn-primary mt-4" disabled={score === null || cloudState === "connecting" || cloudState === "saving"} onClick={async () => {
                  if (score === null) return;
                  const savedScore = score;
                  const saved = await runCloudAction(() => recordAttempt(user.uid, { subject: timedQuestion.subject, topic: timedQuestion.topic, questionId: "sample-simultaneous-equations", score: savedScore, total: 4, correct: savedScore === 4 }), copy.savedMark);
                  if (saved) setScore(null);
                }}>{copy.saveMark}</button>
                <p className="mt-2 text-xs text-burgundy/70" role="status">{copy.sampleAssessmentNote}</p>
              </fieldset>
            </article>
          </section>
        ) : null}

        {view === "notebook" ? (
          <section aria-labelledby="notebook-heading" className="mx-auto max-w-3xl">
            <h1 id="notebook-heading" className="display text-3xl sm:text-4xl">{copy.notebookTitle}</h1>
            <p className="mt-2 text-sm text-burgundy/70">{copy.notebookSub}</p>
            <form className="sheet sheet--plain mt-5 space-y-4 p-5" onSubmit={(event) => void submitNote(event)}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">{copy.noteSubject}<select className="field mt-1" value={noteSubject} onChange={(event) => setNoteSubject(event.target.value)}>{subjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label className="block text-sm font-medium">{copy.noteTopic}<select className="field mt-1" value={noteTopic} onChange={(event) => setNoteTopic(event.target.value)}>{(topicsBySubject[noteSubject] ?? []).map((topic) => <option key={topic.name} value={topic.name}>{topic.name}</option>)}</select></label>
              </div>
              <label className="block text-sm font-medium">{copy.notePlaceholder}<textarea className="field mt-1 min-h-28 resize-y" maxLength={2000} required value={noteText} onChange={(event) => setNoteText(event.target.value)} /></label>
              <button type="submit" disabled={!noteText.trim() || cloudState === "connecting" || cloudState === "saving"} className="btn btn-primary">{copy.addNote}</button>
            </form>
            <ul className="mt-5 space-y-3">
              {notes.length ? notes.map((note) => <li key={note.id} className="sheet sheet--plain p-4 sm:p-5"><div className="flex flex-wrap items-start justify-between gap-2"><p className="text-xs font-medium text-burgundy/70">{subjects.find((item) => item.id === note.subject)?.name ?? note.subject} · {note.topic} · {formatDate(note.createdAt)}</p><button type="button" className="btn btn-ghost btn-sm" disabled={deletingNote === note.id} onClick={async () => { setDeletingNote(note.id); await runCloudAction(() => deleteStudyNote(user.uid, note.id)); setDeletingNote(null); }}>{copy.deleteNote}</button></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6">{note.text}</p></li>) : <li className="sheet sheet--plain p-5 text-sm text-burgundy/70">{copy.noteEmpty}</li>}
            </ul>
          </section>
        ) : null}
      </main>

      <nav aria-label={copy.navLabel} className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-blush-border bg-white px-2 py-2 md:hidden">
        {navItems.map((item) => <button key={item.id} type="button" aria-current={view === item.id ? "page" : undefined} onClick={() => setView(item.id)} className={`rounded-lg px-1 py-2 text-xs font-medium ${view === item.id ? "bg-highlight text-burgundy" : "text-burgundy/70"}`}>{item.label}</button>)}
      </nav>
    </div>
  );
}

function topicKey(subjectId: string, topic: string) {
  const slug = topic.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${subjectId}-${slug}`;
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
      <path d="M21.35 12.23c0-.7-.06-1.36-.18-2H12v3.78h5.23a4.47 4.47 0 0 1-1.94 2.94v2.45h3.14c1.84-1.7 2.92-4.2 2.92-7.17ZM12 21.75c2.63 0 4.84-.87 6.45-2.35l-3.14-2.45c-.87.58-1.98.93-3.31.93-2.55 0-4.72-1.72-5.5-4.04H3.25v2.53A9.75 9.75 0 0 0 12 21.75Zm-5.5-7.91a5.86 5.86 0 0 1 0-3.68V7.63H3.25a9.75 9.75 0 0 0 0 8.75l3.25-2.54ZM12 6.12c1.43 0 2.72.49 3.74 1.47l2.8-2.8A9.32 9.32 0 0 0 12 2.25a9.75 9.75 0 0 0-8.75 5.38L6.5 10.17C7.28 7.84 9.45 6.12 12 6.12Z" />
    </svg>
  );
}
