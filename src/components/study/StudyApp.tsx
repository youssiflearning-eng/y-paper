"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import data from "@/data/study-data.json";
import catalog from "@/data/cambridge-subjects.json";
import { auth as authCopy, onboarding, studyApp as copy } from "@/content";
import { authErrorCode, signInWithGoogle, signOutUser, useAuthSession } from "@/lib/auth";
import { isFirebaseConfigured } from "@/lib/firebase";
import { Logo } from "@/components/ui/Logo";
import { StudySetup, type StudentPreferences } from "@/components/study/StudySetup";
import { PaperLibrary } from "@/components/study/PaperLibrary";
import {
  addStudyNote,
  deleteStudyNote,
  addStudyPlanItem,
  deleteStudyPlanItem,
  setStudyPlanItemCompleted,
  subscribeStudyPlan,
  ensureUserDoc,
  saveStudentPreferences,
  recordAttempt,
  setTopicCompleted,
  subscribeRecentAttempts,
  subscribeStudyNotes,
  subscribeTopicProgress,
  cacheStudentPreferences,
  clearCachedStudentPreferences,
  readCachedStudentPreferences,
  type Attempt,
  type StudyNote,
  type StudyPlanItem,
  type TopicProgress,
} from "@/lib/userData";

type View = "dashboard" | "papers" | "topics" | "planner" | "practice" | "notebook";
type Subject = (typeof catalog.subjects)[number];
type Topic = { name: string };
type CloudState = "connecting" | "ready" | "saving" | "error";
type CloudError = "database" | "permission" | "network" | "generic";

const subjects = catalog.subjects as Subject[];
const topicsBySubject = data.topics as unknown as Record<string, Topic[]>;
const timedQuestion = data.timed;
const navItems = copy.nav as ReadonlyArray<{ id: View; label: string }>;

function topicKey(subjectId: string, topic: string) {
  const slug = topic.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${subjectId}-${slug}`;
}

function friendlyCloudError(error: unknown): CloudError {
  const code = (error as { code?: string; message?: string } | null)?.code ?? "";
  const message = (error as { message?: string } | null)?.message ?? "";
  if (message === "profile-load-timeout") return "network";
  if (code === "permission-denied") return "permission";
  if (code === "not-found" || code === "failed-precondition") return "database";
  if (code === "unavailable" || code === "network-request-failed") return "network";
  return "generic";
}

function authMessage(code: string) {
  if (code === "auth/timeout") return "Sign-in is taking longer than expected. Check your connection and try again.";
  if (code === "auth/unauthorized-domain") return authCopy.unauthorizedDomain;
  if (code === "auth/popup-closed-by-user") return authCopy.closedError;
  if (code === "auth/popup-blocked") return authCopy.popupHelp;
  if (code === "auth/config-missing") return authCopy.configError;
  if (code.includes("network")) return authCopy.networkError;
  return authCopy.genericError;
}

function dateLabel(attempt: Attempt) {
  return attempt.createdAt?.toDate().toLocaleDateString(undefined, { day: "numeric", month: "short" }) ?? copy.dateUnknown;
}

function localDateIso(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(dateIso: string, amount: number) {
  const date = new Date(`${dateIso}T00:00:00`);
  date.setDate(date.getDate() + amount);
  return localDateIso(date);
}

function daysUntil(date: string) {
  const target = new Date(`${date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const difference = Math.ceil((target.getTime() - today.getTime()) / 86_400_000);
  if (difference < 0) return "passed";
  if (difference === 0) return "today";
  if (difference === 1) return "tomorrow";
  return `in ${difference} days`;
}

function formatPlanDate(date: string) {
  const day = daysUntil(date);
  if (day === "today" || day === "tomorrow") return day[0].toUpperCase() + day.slice(1);
  return new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

function withTimeout<T>(promise: Promise<T>, milliseconds: number, message: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), milliseconds);
    promise.then(
      (value) => { window.clearTimeout(timer); resolve(value); },
      (error: unknown) => { window.clearTimeout(timer); reject(error); },
    );
  });
}

export function StudyApp() {
  const { user, loading, redirectError } = useAuthSession();
  const [view, setView] = useState<View>("dashboard");
  const [topicFilter, setTopicFilter] = useState(subjects[0].id);
  const [preferences, setPreferences] = useState<StudentPreferences | null>(null);
  const [setupLoaded, setSetupLoaded] = useState(false);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [editingSetup, setEditingSetup] = useState(false);
  const [topicSearch, setTopicSearch] = useState("");
  const [topicProgress, setTopicProgress] = useState<TopicProgress[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [studyPlan, setStudyPlan] = useState<StudyPlanItem[]>([]);
  const [planSubject, setPlanSubject] = useState(subjects[0].id);
  const [planTopic, setPlanTopic] = useState("");
  const [planDate, setPlanDate] = useState("");
  const [planMinutes, setPlanMinutes] = useState(25);
  const [cloudState, setCloudState] = useState<CloudState>("connecting");
  const [cloudError, setCloudError] = useState<CloudError>("generic");
  const [signInBusy, setSignInBusy] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);
  const [actionError, setActionError] = useState(false);
  const [saveNotice, setSaveNotice] = useState("");
  const [score, setScore] = useState<number | null>(null);
  const [answer, setAnswer] = useState("");
  const [showSampleAnswer, setShowSampleAnswer] = useState(false);
  const [noteSubject, setNoteSubject] = useState(subjects[0].id);
  const [noteTopic, setNoteTopic] = useState(topicsBySubject[subjects[0].id]?.[0]?.name ?? "");
  const [noteText, setNoteText] = useState("");
  const [deletingNote, setDeletingNote] = useState<string | null>(null);
  const [seconds, setSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const activeSubjects = subjects.filter((item) => preferences?.subjects.includes(item.id));
  const activeAttempts = attempts.filter((attempt) => activeSubjects.some((item) => item.name === attempt.subject || item.id === attempt.subject));
  const topicSubject = activeSubjects.find((item) => item.id === topicFilter) ?? activeSubjects[0] ?? subjects[0];
  const matchingTopics = topicsBySubject[topicSubject.id] ?? [];
  const visibleTopics = matchingTopics.filter((topic) => `${topic.name} ${topicSubject.code} ${topicSubject.name}`.toLowerCase().includes(topicSearch.trim().toLowerCase()));
  const completedIds = useMemo(() => new Set(topicProgress.filter((item) => item.completed).map((item) => item.id)), [topicProgress]);
  const activeSubjectIds = preferences?.subjects ?? [];
  const completedCount = topicProgress.filter((item) => item.completed && activeSubjectIds.includes(item.subjectId)).length;
  const totalTopicCount = activeSubjects.reduce((sum, item) => sum + (topicsBySubject[item.id]?.length ?? 0), 0);
  const totalProgress = totalTopicCount ? Math.round((completedCount / totalTopicCount) * 100) : 0;
  const todayIso = localDateIso();
  const weekEndIso = addDays(todayIso, 6);
  const plannedThisWeek = studyPlan.filter((item) => item.dueDate >= todayIso && item.dueDate <= weekEndIso);
  const completedThisWeek = plannedThisWeek.filter((item) => item.completed).length;
  const openPlanItems = studyPlan.filter((item) => !item.completed);
  const cloudMessage = cloudState === "error"
    ? cloudError === "database" ? copy.syncDatabaseMissing
      : cloudError === "permission" ? copy.syncRulesMissing
        : cloudError === "network" ? copy.syncNetwork : copy.syncGeneric
    : cloudState === "saving" ? copy.syncSaving
      : cloudState === "connecting" ? copy.syncConnecting : copy.syncLive;

  useEffect(() => {
    setPlanDate(localDateIso());
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedView = params.get("view");
    const requestedSubject = params.get("subject");
    if (requestedView === "papers" || requestedView === "topics" || requestedView === "planner" || requestedView === "practice" || requestedView === "notebook" || requestedView === "dashboard") setView(requestedView);
    if (requestedSubject && subjects.some((subject) => subject.id === requestedSubject)) setTopicFilter(requestedSubject);
  }, []);

  useEffect(() => {
    if (!user) {
      setTopicProgress([]);
      setAttempts([]);
      setNotes([]);
      setStudyPlan([]);
      setPreferences(null);
      setSetupLoaded(false);
      setCloudState("connecting");
      return;
    }

    let active = true;
    const cachedPreferences = readCachedStudentPreferences(user.uid);
    if (cachedPreferences) {
      setPreferences(cachedPreferences);
      setSetupLoaded(true);
    } else {
      setSetupLoaded(false);
    }
    const unsubscribers: Array<() => void> = [];
    setCloudState(cachedPreferences ? "ready" : "connecting");
    setActionError(false);

    void withTimeout(
      ensureUserDoc(user.uid, { displayName: user.displayName, email: user.email, photoURL: user.photoURL }),
      12_000,
      "profile-load-timeout",
    )
      .then((savedPreferences) => {
        if (!active) return;
        setPreferences(savedPreferences);
        if (savedPreferences) cacheStudentPreferences(user.uid, savedPreferences);
        else clearCachedStudentPreferences(user.uid);
        if (savedPreferences?.subjects.length) {
          setTopicFilter((current) => savedPreferences.subjects.includes(current) ? current : savedPreferences.subjects[0]);
          setNoteSubject((current) => savedPreferences.subjects.includes(current) ? current : savedPreferences.subjects[0]);
          setPlanSubject((current) => savedPreferences.subjects.includes(current) ? current : savedPreferences.subjects[0]);
        }
        setSetupLoaded(true);
        setCloudState("ready");
        const onError = (error: Error) => {
          console.error("Y-Paper cloud sync error", error);
          if (active) {
            setCloudError(friendlyCloudError(error));
            setCloudState("error");
          }
        };
        unsubscribers.push(
          subscribeTopicProgress(user.uid, setTopicProgress, onError),
          subscribeRecentAttempts(user.uid, setAttempts, onError),
          subscribeStudyNotes(user.uid, setNotes, onError),
          subscribeStudyPlan(user.uid, setStudyPlan, onError),
        );
      })
      .catch((error: unknown) => {
        console.error("Y-Paper profile setup error", error);
        if (active) {
          setSetupLoaded(true);
          setCloudError(friendlyCloudError(error));
          setCloudState("error");
        }
      });

    return () => {
      active = false;
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, [user, profileAttempt]);

  useEffect(() => {
    const firstTopic = topicsBySubject[noteSubject]?.[0]?.name ?? "";
    setNoteTopic((current) => (topicsBySubject[noteSubject]?.some((topic) => topic.name === current) ? current : firstTopic));
  }, [noteSubject]);

  useEffect(() => {
    if (!timerRunning) return;
    const timer = window.setInterval(() => {
      setSeconds((remaining) => {
        if (remaining <= 1) {
          window.clearInterval(timer);
          setTimerRunning(false);
          return 0;
        }
        return remaining - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [timerRunning]);

  async function runCloudAction(action: () => Promise<void>, success = ""): Promise<boolean> {
    setActionError(false);
    setSaveNotice("");
    setCloudState("saving");
    try {
      await action();
      setCloudState("ready");
      setSaveNotice(success);
      return true;
    } catch (error) {
      console.error("Y-Paper save error", error);
      setCloudError(friendlyCloudError(error));
      setCloudState("error");
      setActionError(true);
      return false;
    }
  }

  async function savePreferences(next: StudentPreferences) {
    if (!user) return;
    const saved = await runCloudAction(() => saveStudentPreferences(user.uid, next), "Your Y-Paper preferences are saved.");
    if (saved) {
      setPreferences(next);
      cacheStudentPreferences(user.uid, next);
      setTopicFilter(next.subjects[0]);
      setNoteSubject(next.subjects[0]);
      setEditingSetup(false);
    }
  }

  async function submitPlanItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !planTopic.trim() || !planDate) return;
    const saved = await runCloudAction(() => addStudyPlanItem(user.uid, {
      subjectId: planSubject,
      topic: planTopic.trim(),
      dueDate: planDate,
      minutes: planMinutes,
    }));
    if (saved) setPlanTopic("");
  }

  async function togglePlanItem(item: StudyPlanItem) {
    if (!user) return;
    await runCloudAction(() => setStudyPlanItemCompleted(user.uid, item.id, !item.completed));
  }

  async function submitNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !noteText.trim()) return;
    const saved = await runCloudAction(() => addStudyNote(user.uid, { subject: noteSubject, topic: noteTopic, text: noteText.trim() }));
    if (saved) setNoteText("");
  }

  async function submitAttempt() {
    if (!user || score === null) return;
    const savedScore = score;
    const saved = await runCloudAction(() => recordAttempt(user.uid, {
      subject: timedQuestion.subject,
      topic: timedQuestion.topic,
      questionId: "sample-simultaneous-equations",
      answerText: answer.trim(),
      score: savedScore,
      total: 4,
      correct: savedScore === 4,
    }), copy.savedAttempt);
    if (saved) {
      setScore(null);
      setAnswer("");
    }
  }

  if (loading) return <LoadingPanel label={copy.loading} />;

  if (!isFirebaseConfigured) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-blush px-4 py-12">
        <section className="w-full max-w-lg rounded-[28px] border border-blush-border bg-white p-8 sm:p-12">
          <Link href="/" className="text-sm font-semibold text-burgundy">← {copy.backHome}</Link>
          <h1 className="mt-10 text-4xl font-semibold tracking-[-.05em]">{copy.loginTitle}</h1>
          <p className="mt-4 leading-7 text-burgundy/70">{authCopy.configError}</p>
        </section>
      </main>
    );
  }

  if (!user) {
    const currentError = signInError ?? redirectError;
    return (
      <main className="grid min-h-dvh bg-blush lg:grid-cols-[1.05fr_.95fr]">
        <section className="relative flex min-h-[40vh] flex-col justify-between overflow-hidden bg-burgundy p-7 text-white sm:p-10 lg:min-h-dvh lg:p-14">
          <Link href="/" aria-label="Y-Paper home" className="relative z-10 w-fit rounded-md"><Logo light className="w-[7rem]" /></Link>
          <div className="relative z-10 max-w-xl py-10 lg:py-0">
            <p className="text-sm font-medium text-blush">Private study space · Google sign-in</p>
            <h1 className="mt-5 text-5xl font-semibold leading-[.98] tracking-[-.06em] sm:text-6xl">{copy.loginTitle}</h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-blush/90">{copy.loginBody}</p>
            <ul className="mt-8 space-y-3 text-sm text-blush/90">{copy.loginBenefits.map((item) => <li key={item} className="flex items-center gap-3"><span className="flex size-6 items-center justify-center rounded-full border border-blush/50 text-xs">✓</span>{item}</li>)}</ul>
          </div>
          <p className="relative z-10 text-xs text-blush/80">{copy.loginFootnote}</p>
          <span aria-hidden="true" className="pointer-events-none absolute -right-20 top-1/4 size-72 rounded-full border border-blush/15 sm:size-96" />
          <span aria-hidden="true" className="pointer-events-none absolute -right-8 top-[31%] size-52 rounded-full border border-blush/15 sm:size-72" />
        </section>
        <section className="flex items-center justify-center px-4 py-12 sm:px-8">
          <div className="w-full max-w-md rounded-[28px] border border-blush-border bg-white p-7 sm:p-10">
            <Link href="/" className="text-sm font-medium text-burgundy/70">← {copy.backHome}</Link>
            <p className="eyebrow mt-9">{copy.accountTitle}</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-.04em]">{copy.accountHeading}</h2>
            <p className="mt-3 text-sm leading-6 text-burgundy/70">{copy.accountBody}</p>
            <button type="button" className="btn btn-primary mt-7 w-full" disabled={signInBusy} onClick={async () => {
              setSignInBusy(true);
              setSignInError(null);
              try {
                await signInWithGoogle();
              } catch (error) {
                setSignInError(authErrorCode(error));
              } finally {
                setSignInBusy(false);
              }
            }}><GoogleMark />{signInBusy ? authCopy.signingIn : authCopy.signIn}</button>
            {currentError ? <div role="alert" className="mt-4 rounded-xl border border-blush-border bg-blush p-3 text-sm leading-6 text-burgundy">{authMessage(currentError)}{currentError === "auth/unauthorized-domain" ? <strong className="mt-1 block">{typeof window !== "undefined" ? window.location.hostname : "y-paper.vercel.app"}</strong> : null}</div> : null}
            <p className="mt-5 text-center text-xs text-burgundy/70">{copy.loginFootnote}</p>
          </div>
        </section>
      </main>
    );
  }

  const firstName = user.displayName?.split(" ")[0] ?? copy.studentFallback;
  const isBusy = cloudState === "connecting" || cloudState === "saving";
  const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;

  if (!setupLoaded) return <LoadingPanel label={copy.loading} />;

  if (!preferences || editingSetup) {
    return <StudySetup subjects={subjects} initial={preferences} saving={cloudState === "saving"} saveError={cloudState === "error" ? cloudMessage : actionError ? copy.genericError : ""} onSave={(next) => void savePreferences(next)} onRetry={() => setProfileAttempt((attempt) => attempt + 1)} onCancel={preferences ? () => setEditingSetup(false) : undefined} />;
  }

  return (
    <div className="study-shell min-h-dvh bg-blush lg:flex">
      <aside className="study-sidebar sticky top-0 z-30 hidden h-dvh w-[264px] shrink-0 flex-col border-r border-blush-border bg-white px-5 py-6 lg:flex">
        <Link href="/" aria-label="Y-Paper home" className="flex w-fit items-center rounded-md"><Logo light className="w-[6.5rem]" /></Link>
        <p className="mt-10 px-3 text-xs font-semibold text-burgundy/50">{copy.sideLabel}</p>
        <nav aria-label={copy.navLabel} className="mt-3 space-y-1">
          {navItems.map((item) => <button key={item.id} type="button" onClick={() => setView(item.id)} aria-current={view === item.id ? "page" : undefined} className={`app-nav-item ${view === item.id ? "app-nav-item--active" : ""}`}><NavIcon view={item.id} />{item.label}</button>)}
        </nav>
        <div className="mt-auto rounded-2xl border border-blush-border bg-blush p-4">
          <span className="flex items-center gap-2 text-xs font-medium text-burgundy/70"><span className={`size-2 rounded-full ${cloudState === "error" ? "bg-burgundy" : "bg-burgundy/70"}`} />{cloudState === "error" ? copy.syncNeedsAttention : cloudState === "saving" ? copy.syncSaving : cloudState === "connecting" ? copy.syncConnecting : copy.syncLive}</span>
          <p className="mt-3 truncate text-sm font-semibold">{user.displayName ?? user.email}</p>
          <button type="button" onClick={() => setEditingSetup(true)} className="mt-3 block text-xs font-medium text-burgundy/70 underline underline-offset-4 hover:text-burgundy">Edit subjects</button>
          <button type="button" onClick={() => void signOutUser()} className="mt-2 text-xs font-medium text-burgundy/70 underline underline-offset-4 hover:text-burgundy">{authCopy.signOut}</button>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="study-topbar sticky top-0 z-20 border-b border-blush-border bg-white/95 backdrop-blur-sm">
          <div className="flex min-h-16 items-center justify-between gap-4 px-4 sm:px-7 lg:px-10">
            <Link href="/" aria-label="Y-Paper home" className="flex items-center rounded-md lg:hidden"><Logo className="w-[5.5rem]" /></Link>
            <div className="hidden min-w-0 lg:block"><p className="truncate text-sm font-semibold">{pageTitle(view)}</p><p className="mt-0.5 text-xs text-burgundy/60">{user.email}</p></div>
            <span className={`ml-auto hidden items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium sm:flex ${cloudState === "error" ? "border-burgundy/40 bg-blush" : "border-blush-border bg-white"}`} role="status"><span className={`size-2 rounded-full ${cloudState === "error" ? "bg-burgundy" : "bg-burgundy/70"}`} />{cloudState === "error" ? copy.syncNeedsAttention : cloudState === "saving" ? copy.syncSaving : cloudState === "connecting" ? copy.syncConnecting : copy.syncLive}</span>
            <button type="button" onClick={() => setView("planner")} className="btn btn-primary btn-sm hidden md:inline-flex">Plan a session <ArrowIcon /></button>
            <button type="button" onClick={() => setEditingSetup(true)} className="hidden text-xs font-medium underline underline-offset-4 sm:inline-flex">Edit subjects</button>
            <button type="button" onClick={() => setEditingSetup(true)} className="btn btn-ghost btn-sm sm:hidden">Setup</button>
            <button type="button" onClick={() => void signOutUser()} className="btn btn-ghost btn-sm lg:hidden">{authCopy.signOut}</button>
          </div>
        </header>

        <main className="study-main mx-auto max-w-[1180px] px-4 py-6 sm:px-7 sm:py-8 lg:px-10">
          {cloudState === "error" ? <section className="mb-6 flex items-start gap-3 rounded-2xl border border-blush-border bg-white p-4" role="alert"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-highlight font-semibold">!</span><div><h2 className="font-semibold">{copy.syncNeedsAttention}</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-burgundy/70">{cloudMessage}</p><button type="button" onClick={() => setProfileAttempt((attempt) => attempt + 1)} className="mt-2 text-sm font-semibold text-burgundy underline underline-offset-4">Retry sync</button></div></section> : null}
          {actionError ? <p role="alert" className="mb-4 text-sm font-medium">{copy.genericError}</p> : null}
          {saveNotice ? <p role="status" className="mb-4 text-sm font-semibold">{saveNotice}</p> : null}

          {view === "dashboard" ? <section>
            <div className="dashboard-hero relative overflow-hidden rounded-[28px] bg-white p-6 text-burgundy sm:p-9">
              <div className="dashboard-hero-copy relative z-10">
                <p className="font-hand text-2xl text-burgundy">{copy.greeting}, {firstName}</p>
                <p className="mt-2 text-xs font-semibold uppercase tracking-[.13em] text-burgundy/55">{copy.boardLabel} · {onboarding.sessions.find((session) => session.id === preferences.examSession)?.label} {preferences.examYear}</p>
                <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-[-.055em] sm:text-5xl">{copy.overviewTitle}</h1>
                <p className="mt-3 max-w-lg text-sm leading-6 text-burgundy/70">{copy.overviewIntro}</p>
                <button type="button" onClick={() => setView("practice")} className="btn btn-primary mt-6">{copy.continuePractice}<ArrowIcon /></button>
              </div>
              <div className="dashboard-progress-card" aria-label={`${totalProgress}% ${copy.progressLabel}`}>
                <span className="dashboard-progress-value">{totalProgress}<small>%</small></span>
                <span className="dashboard-progress-label">{copy.progressLabel}</span>
                <span className="dashboard-progress-rule" aria-hidden="true"><i style={{ width: `${totalProgress}%` }} /></span>
                <span className="dashboard-progress-foot">{completedCount} of {totalTopicCount} topics</span>
              </div>
            </div>

            {preferences.remindersEnabled ? <p className="mt-4 rounded-xl border border-blush-border bg-white px-4 py-3 text-sm leading-6">{onboarding.reminderNudge}</p> : null}

            <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard label={copy.revisedTopics} value={`${completedCount}/${totalTopicCount}`} detail={copy.starterListNote} />
              <StatCard label={copy.practiceMarks} value={String(activeAttempts.length)} detail={copy.savedToAccount} />
              <StatCard label={copy.notebookNotes} value={String(notes.length)} detail={copy.privateAccount} />
              <StatCard label="Open study sessions" value={String(openPlanItems.length)} detail={`${completedThisWeek}/${plannedThisWeek.length} done this week`} />
            </div>
            <section className="plan-preview mt-6" aria-labelledby="plan-preview-title">
              <div className="plan-preview-head"><div><p className="setup-section-kicker">A LIGHTER WAY TO STAY ON TRACK</p><h2 id="plan-preview-title">Your next study sessions</h2></div><button type="button" onClick={() => setView("planner")} className="btn btn-secondary btn-sm">Open study plan <ArrowIcon /></button></div>
              {openPlanItems.length ? <ul className="plan-preview-list">{openPlanItems.slice(0, 3).map((item) => <li key={item.id}><span className="plan-preview-date">{formatPlanDate(item.dueDate)}</span><span className="plan-preview-topic">{item.topic}</span><span className="plan-preview-meta">{subjects.find((subject) => subject.id === item.subjectId)?.name ?? item.subjectId} · {item.minutes} min</span></li>)}</ul> : <p className="plan-preview-empty">No sessions planned yet. Add one small, specific revision block and future-you is already ahead.</p>}
            </section>

            <div className="mt-9 flex flex-wrap items-end justify-between gap-4">
              <div><p className="eyebrow">{copy.subjectSection}</p><h2 className="mt-3 text-2xl font-semibold tracking-[-.04em]">{copy.subjectHeading}</h2></div>
              <button type="button" onClick={() => setView("topics")} className="link-quiet">{copy.browseTopics}<span aria-hidden="true"> ↗</span></button>
            </div>
            <div className="mt-4 grid gap-4 xl:grid-cols-3">
              {activeSubjects.map((item) => {
                const list = topicsBySubject[item.id] ?? [];
                const done = list.filter((topic) => completedIds.has(topicKey(item.id, topic.name))).length;
                const pct = list.length ? Math.round(done / list.length * 100) : 0;
                return <article key={item.id} className="rounded-2xl border border-blush-border bg-white p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-medium text-burgundy/60">{copy.subjectCode} {item.code}</p><h3 className="mt-1 text-xl font-semibold tracking-[-.03em]">{item.name}</h3></div>{list.length ? <ProgressDonut value={pct} /> : <span className="chip">{copy.catalogueOnly}</span>}</div>
                  {list.length ? <><div className="mt-5 h-2 overflow-hidden rounded-full border border-blush-border bg-blush" role="progressbar" aria-label={`${item.name} ${copy.progressLabel}`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span className="block h-full rounded-full bg-burgundy transition-[width] duration-300" style={{ width: `${pct}%` }} /></div><div className="mt-2 flex items-center justify-between text-xs text-burgundy/70"><span>{done} {copy.of} {list.length} {copy.subjectProgress}</span><span>{pct}%</span></div><p className="mt-3 text-xs leading-5 text-burgundy/60">{copy.subjectSampleStatus}</p></> : <p className="mt-5 min-h-[3.5rem] text-sm leading-6 text-burgundy/65">{copy.noSubjectMaterials}</p>}
                  <div className="mt-4 flex min-h-10 flex-wrap items-center gap-x-4 gap-y-1 border-t border-blush-border pt-3 text-xs text-burgundy/65">
                    {preferences.examDates[item.id] ? <span>Exam {new Date(`${preferences.examDates[item.id]}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" })} · {daysUntil(preferences.examDates[item.id])}</span> : <span>No exam date set</span>}
                    {preferences.targetGrades[item.id] ? <span>Target grade {preferences.targetGrades[item.id]}</span> : null}
                  </div>
                  <button type="button" onClick={() => { setTopicFilter(item.id); setView("topics"); }} className="btn btn-secondary btn-sm mt-4">{copy.openTopics}</button>
                </article>;
              })}
            </div>

            <section className="mt-8 rounded-2xl border border-blush-border bg-white p-5 sm:p-6" aria-labelledby="progress-map-heading">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 id="progress-map-heading" className="text-lg font-semibold">{copy.heatmapTitle}</h2><p className="mt-1 text-sm text-burgundy/65">{copy.heatmapIntro}</p></div><div className="flex gap-3 text-xs text-burgundy/65"><span><i className="mr-1 inline-block size-3 rounded-sm bg-burgundy align-[-2px]" />{copy.heatmapDone}</span><span><i className="mr-1 inline-block size-3 rounded-sm border border-blush-border bg-blush align-[-2px]" />{copy.heatmapTodo}</span></div></div>
              <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-3">{activeSubjects.map((item) => { const points = topicsBySubject[item.id] ?? []; return <div key={item.id}><h3 className="mb-2 text-xs font-semibold text-burgundy/75">{item.name}</h3>{points.length ? <div className="flex flex-wrap gap-1.5">{points.map((topic) => { const done = completedIds.has(topicKey(item.id, topic.name)); return <button key={topic.name} type="button" title={`${topic.name} · ${done ? copy.heatmapDone : copy.heatmapTodo}`} aria-label={`${item.name}: ${topic.name}, ${done ? copy.heatmapDone : copy.heatmapTodo}`} onClick={() => { setTopicFilter(item.id); setView("topics"); }} className={`size-5 rounded-[5px] border transition-transform hover:scale-110 focus-visible:scale-110 ${done ? "border-burgundy bg-burgundy" : "border-blush-border bg-blush"}`} />; })}</div> : <p className="text-xs text-burgundy/55">{copy.noSubjectMaterials}</p>}</div>; })}</div>
            </section>

            <div className="mt-9 grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
              <section className="rounded-2xl border border-blush-border bg-white p-5 sm:p-6" aria-labelledby="recent-heading"><div className="flex items-center justify-between gap-3"><h2 id="recent-heading" className="text-lg font-semibold">{copy.recentActivity}</h2><button type="button" onClick={() => setView("practice")} className="text-sm font-medium text-burgundy/70 underline underline-offset-4">{copy.practiceLink}</button></div>
                {activeAttempts.length ? <ul className="mt-3 divide-y divide-blush-border">{activeAttempts.slice(0, 5).map((attempt) => <li key={attempt.id} className="flex items-center justify-between gap-4 py-3"><div className="min-w-0"><p className="truncate text-sm font-medium">{attempt.topic}</p><p className="mt-1 text-xs text-burgundy/60">{attempt.subject} · {dateLabel(attempt)}</p></div><span className="shrink-0 rounded-lg bg-blush px-3 py-2 text-sm font-semibold tabular-nums">{attempt.score}/{attempt.total}</span></li>)}</ul> : <p className="mt-3 rounded-xl bg-blush p-4 text-sm leading-6 text-burgundy/70">{copy.emptyActivity}</p>}
              </section>
              <section className="rounded-2xl border border-blush-border bg-white p-5 sm:p-6"><div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">{copy.quickActions}</h2><span className="text-xs text-burgundy/60">{copy.oneStep}</span></div><div className="mt-4 grid gap-3"><QuickAction icon="topic" label={copy.openTopics} detail={copy.quickTopics} onClick={() => setView("topics")} /><QuickAction icon="planner" label="Plan one study session" detail="Choose a subject, topic and time block" onClick={() => setView("planner")} /><QuickAction icon="practice" label={copy.continuePractice} detail={copy.quickPractice} onClick={() => setView("practice")} /><QuickAction icon="note" label={copy.notebookTitle} detail={copy.quickNotebook} onClick={() => setView("notebook")} /></div></section>
            </div>
          </section> : null}

          {view === "planner" ? <section className="planner-page" aria-labelledby="planner-title">
            <div className="planner-page-heading"><div><p className="eyebrow">A plan that fits real life</p><h1 id="planner-title">Small sessions. Steady progress.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-burgundy/70">Turn a subject into one clear next step. Your plan is private, syncs with your account, and can change whenever your week does.</p></div><span className="planner-week-total"><strong>{completedThisWeek}/{plannedThisWeek.length}</strong><span>sessions done this week</span></span></div>
            <div className="planner-week-strip" aria-label="Your next seven days">{Array.from({ length: 7 }, (_, index) => { const date = addDays(todayIso, index); const count = studyPlan.filter((item) => item.dueDate === date && !item.completed).length; return <div key={date} className={`planner-day${date === todayIso ? " planner-day--today" : ""}`}><span>{index === 0 ? "Today" : new Date(`${date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</span><strong>{new Date(`${date}T00:00:00`).getDate()}</strong><small>{count ? `${count} ${count === 1 ? "session" : "sessions"}` : "Open"}</small></div>; })}</div>
            <div className="planner-layout">
              <form className="planner-create" onSubmit={(event) => void submitPlanItem(event)}><div className="planner-form-title"><span className="planner-form-index">+</span><div><p className="setup-section-kicker">MAKE IT SPECIFIC</p><h2>Add a study session</h2></div></div>
                <label className="planner-label">Subject<select className="field mt-2" value={planSubject} onChange={(event) => setPlanSubject(event.target.value)}>{activeSubjects.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.code}</option>)}</select></label>
                <label className="planner-label">What will you work on?<input required maxLength={120} className="field mt-2" value={planTopic} onChange={(event) => setPlanTopic(event.target.value)} placeholder="e.g. Review refraction questions" /></label>
                <div className="grid gap-3 sm:grid-cols-2"><label className="planner-label">When?<input required min={todayIso} type="date" className="field mt-2" value={planDate} onChange={(event) => setPlanDate(event.target.value)} /></label><label className="planner-label">Time block<select className="field mt-2" value={planMinutes} onChange={(event) => setPlanMinutes(Number(event.target.value))}>{[15, 25, 40, 60].map((minutes) => <option key={minutes} value={minutes}>{minutes} minutes</option>)}</select></label></div>
                <button type="submit" disabled={!planTopic.trim() || isBusy || !activeSubjects.length} className="btn btn-primary w-full">Add to my plan <ArrowIcon /></button>
                <p className="planner-privacy">✳ Saved privately to your Y-Paper account</p>
              </form>
              <section className="planner-sessions" aria-labelledby="sessions-heading"><div className="planner-sessions-head"><div><p className="setup-section-kicker">YOUR UPCOMING WORK</p><h2 id="sessions-heading">Study sessions</h2></div><span className="planner-session-count">{openPlanItems.length} open</span></div>
                {studyPlan.length ? <ul className="planner-session-list">{studyPlan.map((item) => { const subject = subjects.find((candidate) => candidate.id === item.subjectId); const overdue = !item.completed && item.dueDate < todayIso; return <li key={item.id} className={`planner-session${item.completed ? " planner-session--done" : ""}`}>
                  <button type="button" className="planner-check" disabled={isBusy} aria-pressed={item.completed} aria-label={item.completed ? `Reopen ${item.topic}` : `Mark ${item.topic} complete`} onClick={() => void togglePlanItem(item)}>{item.completed ? "✓" : ""}</button>
                  <div className="planner-session-copy"><h3>{item.topic}</h3><p>{subject?.name ?? item.subjectId} · {item.minutes} min</p></div>
                  <div className={`planner-session-date${overdue ? " planner-session-date--overdue" : ""}`}><strong>{overdue ? "Past due" : formatPlanDate(item.dueDate)}</strong><small>{item.dueDate}</small></div>
                  <button type="button" className="planner-delete" disabled={isBusy} aria-label={`Delete ${item.topic}`} onClick={() => void runCloudAction(() => deleteStudyPlanItem(user.uid, item.id))}>Remove</button>
                </li>; })}</ul> : <div className="planner-empty"><span aria-hidden="true">↗</span><h3>Your week is still yours.</h3><p>Add one small session to get started. You can adjust or clear it any time.</p></div>}
              </section>
            </div>
          </section> : null}

          {view === "papers" ? <PaperLibrary subjects={activeSubjects} /> : null}

          {view === "topics" ? <section>
            <div className="max-w-3xl"><p className="eyebrow">{copy.topicEyebrow}</p><h1 className="mt-3 text-3xl font-semibold tracking-[-.05em] sm:text-4xl">{copy.topicTitle}</h1><p className="mt-3 text-sm leading-6 text-burgundy/70">{copy.topicIntro}</p></div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label={copy.allSubjects}>{activeSubjects.map((item) => <button key={item.id} type="button" aria-pressed={topicFilter === item.id} onClick={() => setTopicFilter(item.id)} className={`subject-tab${topicFilter === item.id ? " subject-tab--active" : ""}`}>{item.name}</button>)}</div>
              <label className="w-full sm:max-w-sm"><span className="sr-only">{copy.topicSearchLabel}</span><input type="search" className="field" value={topicSearch} onChange={(event) => { const value = event.target.value; setTopicSearch(value); const matchedSubject = activeSubjects.find((item) => item.code.toLowerCase().includes(value.trim().toLowerCase())); if (matchedSubject && value.trim()) setTopicFilter(matchedSubject.id); }} placeholder={copy.topicSearchPlaceholder} /></label>
            </div>
            <div className="mt-5 rounded-2xl border border-blush-border bg-white p-5 sm:p-7"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-burgundy/60">{topicSubject.code} · {topicSubject.name} · {copy.boardLabel}</p><h2 className="mt-1 text-xl font-semibold">{copy.topicProgressHeading}</h2><p className="mt-2 max-w-3xl text-xs leading-5 text-burgundy/60">{copy.boardDataNote}</p></div><span className="rounded-xl bg-blush px-3 py-2 text-sm font-semibold">{(topicsBySubject[topicSubject.id] ?? []).filter((topic) => completedIds.has(topicKey(topicSubject.id, topic.name))).length}/{(topicsBySubject[topicSubject.id] ?? []).length} {copy.revised.toLowerCase()}</span></div>
              <ul className="mt-5 divide-y divide-blush-border">{visibleTopics.map((topic) => { const id = topicKey(topicSubject.id, topic.name); const done = completedIds.has(id); return <li key={topic.name} className="flex flex-wrap items-center justify-between gap-3 py-4"><div className="flex min-w-0 items-center gap-3"><span className={`flex size-9 shrink-0 items-center justify-center rounded-full border ${done ? "border-burgundy bg-burgundy text-white" : "border-blush-border bg-white"}`} aria-hidden="true">{done ? "✓" : "·"}</span><div className="min-w-0"><h3 className="truncate font-medium">{topic.name}</h3><p className="mt-1 text-xs text-burgundy/60">{copy.topicFileStatus}</p></div></div><button type="button" disabled={isBusy} aria-pressed={done} onClick={() => void runCloudAction(() => setTopicCompleted(user.uid, topicSubject.id, topic.name, !done))} className={`btn btn-sm ${done ? "btn-secondary" : "btn-primary"}`}>{done ? copy.undoRevised : copy.markRevised}</button></li>; })}</ul>
              {!matchingTopics.length ? <p className="rounded-xl bg-blush p-5 text-sm leading-6 text-burgundy/70">{copy.noTopicMap}</p> : !visibleTopics.length ? <p className="py-8 text-center text-sm text-burgundy/65">{copy.topicNoResults}</p> : null}
            </div>
          </section> : null}

          {view === "practice" ? <section className="mx-auto max-w-5xl">
            <div className="max-w-3xl"><p className="eyebrow">{copy.practiceEyebrow}</p><h1 className="mt-3 text-3xl font-semibold tracking-[-.05em] sm:text-4xl">{copy.practiceTitle}</h1><p className="mt-3 text-sm leading-6 text-burgundy/70">{copy.practiceIntro}</p></div>
            {activeSubjects.some((item) => item.id === "mathematics") ? <div className="mt-6 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_280px]">
              <article className="rounded-2xl border border-blush-border bg-white p-5 sm:p-8"><div className="flex flex-wrap items-center justify-between gap-3"><div><span className="chip chip--outline">{copy.sampleLabel}</span><p className="mt-3 text-xs font-medium text-burgundy/60">{timedQuestion.subject} · {timedQuestion.topic} · {timedQuestion.marks} {copy.marks}</p></div><button type="button" className="btn btn-ghost btn-sm xl:hidden" aria-label={copy.timerLabel}>{time}</button></div>
                <p className="mt-6 text-lg leading-8">{timedQuestion.question}</p>
                <label className="mt-6 block text-sm font-semibold">{copy.answerLabel}<textarea className="field mt-2 min-h-36 resize-y font-normal" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={copy.answerPlaceholder} /></label>
                <div className="mt-4"><button type="button" aria-expanded={showSampleAnswer} className="link-quiet text-sm" onClick={() => setShowSampleAnswer((shown) => !shown)}>{showSampleAnswer ? copy.hideWorking : copy.showWorking}</button>{showSampleAnswer ? <p className="mt-3 rounded-xl border border-blush-border bg-blush p-4 font-hand text-2xl">{timedQuestion.sampleAnswer}</p> : null}</div>
                <fieldset className="mt-7 border-t border-blush-border pt-6" disabled={isBusy}><legend className="text-sm font-semibold">{copy.selfMarkLabel}</legend><div className="mt-3 flex flex-wrap gap-2">{[0, 1, 2, 3, 4].map((value) => <button key={value} type="button" aria-pressed={score === value} onClick={() => setScore(value)} className={`score-option${score === value ? " score-option--active" : ""}`}>{value} <span className="text-xs font-normal">/ 4</span></button>)}</div><button type="button" disabled={score === null || isBusy} onClick={() => void submitAttempt()} className="btn btn-primary mt-5">{copy.saveAttempt}</button><p className="mt-3 text-xs leading-5 text-burgundy/60">{copy.selfMarkNote}</p></fieldset>
              </article>
              <aside className="rounded-2xl border border-blush-border bg-white p-5"><p className="text-sm font-semibold">{copy.timerLabel}</p><p className="mt-3 text-4xl font-semibold tracking-[-.06em] tabular-nums">{time}</p><p className="mt-1 text-xs text-burgundy/60">{copy.timerLength}</p><div className="mt-4 flex flex-wrap gap-2"><button type="button" onClick={() => setTimerRunning((running) => !running)} className="btn btn-secondary btn-sm">{timerRunning ? copy.pauseTimer : seconds < 25 * 60 ? copy.resumeTimer : copy.startTimer}</button><button type="button" onClick={() => { setSeconds(25 * 60); setTimerRunning(false); }} className="btn btn-ghost btn-sm">{copy.resetTimer}</button></div><div className="mt-5 border-t border-blush-border pt-4"><p className="text-xs leading-5 text-burgundy/70">{copy.timerNote}</p></div></aside>
            </div> : <div className="mt-6 rounded-2xl border border-blush-border bg-white p-6 text-sm leading-6 text-burgundy/70">The only bundled practice prompt is a Mathematics sample right now. Add Mathematics to Y-Paper to use it; topic tracking and your notebook are ready for the other subjects you selected.</div>}
          </section> : null}

          {view === "notebook" ? <section className="mx-auto max-w-5xl">
            <div className="max-w-3xl"><p className="eyebrow">{copy.notebookEyebrow}</p><h1 className="mt-3 text-3xl font-semibold tracking-[-.05em] sm:text-4xl">{copy.notebookTitle}</h1><p className="mt-3 text-sm leading-6 text-burgundy/70">{copy.notebookIntro}</p></div>
            <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.85fr)]">
              <form className="rounded-2xl border border-blush-border bg-white p-5 sm:p-6" onSubmit={(event) => void submitNote(event)}><h2 className="text-lg font-semibold">{copy.addReminder}</h2><div className="mt-4 grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">{copy.noteSubject}<select className="field mt-1" value={noteSubject} onChange={(event) => setNoteSubject(event.target.value)}>{activeSubjects.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="block text-sm font-medium">{copy.noteTopic}{topicsBySubject[noteSubject]?.length ? <select className="field mt-1" value={noteTopic} onChange={(event) => setNoteTopic(event.target.value)}>{(topicsBySubject[noteSubject] ?? []).map((topic) => <option key={topic.name} value={topic.name}>{topic.name}</option>)}</select> : <input required className="field mt-1" value={noteTopic} onChange={(event) => setNoteTopic(event.target.value)} placeholder={copy.noteTopicPlaceholder} />}</label></div><label className="mt-4 block text-sm font-medium">{copy.notePlaceholder}<textarea required maxLength={2000} className="field mt-1 min-h-36 resize-y font-normal" value={noteText} onChange={(event) => setNoteText(event.target.value)} /></label><div className="mt-2 flex items-center justify-between gap-3 text-xs text-burgundy/60"><span>{copy.noteLimit}</span><span>{noteText.length}/2000</span></div><button type="submit" disabled={!noteText.trim() || isBusy} className="btn btn-primary mt-5">{copy.addNote}</button></form>
              <section className="rounded-2xl border border-blush-border bg-white p-5 sm:p-6" aria-labelledby="notes-heading"><div className="flex items-center justify-between gap-3"><h2 id="notes-heading" className="text-lg font-semibold">{copy.savedNotes}</h2><span className="rounded-lg bg-blush px-2.5 py-1 text-xs font-semibold">{notes.length}</span></div>{notes.length ? <ul className="mt-4 space-y-3">{notes.map((note) => <li key={note.id} className="rounded-xl border border-blush-border p-4"><div className="flex items-start justify-between gap-3"><p className="text-xs font-medium text-burgundy/60">{subjects.find((item) => item.id === note.subject)?.name ?? note.subject} · {note.topic}</p><button type="button" disabled={deletingNote === note.id} onClick={async () => { setDeletingNote(note.id); await runCloudAction(() => deleteStudyNote(user.uid, note.id)); setDeletingNote(null); }} className="text-xs font-medium text-burgundy/70 underline underline-offset-4">{copy.deleteNote}</button></div><p className="mt-3 whitespace-pre-wrap text-sm leading-6">{note.text}</p><p className="mt-3 text-xs text-burgundy/50">{note.createdAt?.toDate().toLocaleDateString() ?? copy.dateLabel}</p></li>)}</ul> : <div className="mt-4 rounded-xl bg-blush p-5 text-sm leading-6 text-burgundy/70">{copy.emptyNotes}</div>}</section>
            </div>
          </section> : null}
        </main>
      </div>

      <nav aria-label={copy.navLabel} className="study-mobile-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-blush-border bg-white px-2 pb-[max(.5rem,env(safe-area-inset-bottom))] pt-2 lg:hidden">{navItems.map((item) => <button key={item.id} type="button" aria-current={view === item.id ? "page" : undefined} onClick={() => setView(item.id)} className={`mobile-nav-item${view === item.id ? " mobile-nav-item--active" : ""}`}><NavIcon view={item.id} /><span>{item.label}</span></button>)}</nav>
    </div>
  );
}

function LoadingPanel({ label }: { label: string }) {
  return (
    <main className="study-loading" role="status" aria-live="polite">
      <section className="study-loading-card" aria-label={label}>
        <div className="study-loading-brand"><span className="study-loading-mark" aria-hidden="true">Y</span><span>Y-PAPER <i>·</i> CAMBRIDGE IGCSE</span></div>
        <div className="study-loading-copy"><p className="study-loading-kicker">YOUR STUDY SPACE</p><h1>Getting things ready.</h1><p>{label}</p></div>
        <div className="study-loading-skeleton" aria-hidden="true"><i /><i /><i /></div>
        <div className="study-loading-track" aria-hidden="true"><i /></div>
        <p className="study-loading-foot">Connecting your private study data</p>
      </section>
    </main>
  );
}

function pageTitle(view: View) {
  return navItems.find((item) => item.id === view)?.label ?? copy.brand;
}

function StatCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <article className="rounded-2xl border border-blush-border bg-white p-4 sm:p-5"><p className="text-xs font-medium text-burgundy/60">{label}</p><div className="mt-2 flex items-end justify-between gap-3"><span className="text-3xl font-semibold tracking-[-.05em] tabular-nums">{value}</span><span className="max-w-32 text-right text-xs leading-5 text-burgundy/60">{detail}</span></div></article>;
}

function ProgressDonut({ value }: { value: number }) {
  const circumference = 2 * Math.PI * 16;
  return <span className="relative flex size-12 items-center justify-center"><svg aria-hidden="true" viewBox="0 0 40 40" className="absolute inset-0 size-full -rotate-90"><circle cx="20" cy="20" r="16" fill="none" stroke="rgb(93 2 42 / .12)" strokeWidth="3"/><circle cx="20" cy="20" r="16" fill="none" stroke="#5d022a" strokeWidth="3" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - value / 100)} strokeLinecap="round"/></svg><span className="text-[11px] font-semibold tabular-nums">{value}%</span></span>;
}

function QuickAction({ icon, label, detail, onClick }: { icon: "topic" | "planner" | "practice" | "note"; label: string; detail: string; onClick: () => void }) {
  return <button type="button" onClick={onClick} className="flex items-center gap-3 rounded-xl border border-blush-border p-3 text-left transition-colors hover:bg-blush"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-highlight"><NavIcon view={icon === "topic" ? "topics" : icon === "planner" ? "planner" : icon === "practice" ? "practice" : "notebook"} /></span><span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="mt-0.5 block text-xs text-burgundy/60">{detail}</span></span><span className="text-lg text-burgundy/50" aria-hidden="true">→</span></button>;
}

function NavIcon({ view }: { view: View }) {
  const paths: Record<View, string> = {
    dashboard: "M4 4h6v6H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 14h6v6H4z",
    papers: "M7 3h8l4 4v14H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm8 0v5h5M9 12h7M9 16h7",
    topics: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
    planner: "M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Zm3 8h3m-3 4h7",
    practice: "M12 3v3m0 12v3m9-9h-3M6 12H3m15.36-6.36-2.12 2.12M7.76 16.24l-2.12 2.12m12.72 0-2.12-2.12M7.76 7.76 5.64 5.64M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    notebook: "M6 4h12a2 2 0 0 1 2 2v14H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 0v14m4-9h6m-6 4h6",
  };
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={paths[view]} /></svg>;
}

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="currentColor"><path d="M21.35 12.23c0-.7-.06-1.36-.18-2H12v3.78h5.23a4.47 4.47 0 0 1-1.94 2.94v2.45h3.14c1.84-1.7 2.92-4.2 2.92-7.17ZM12 21.75c2.63 0 4.84-.87 6.45-2.35l-3.14-2.45c-.87.58-1.98.93-3.31.93-2.55 0-4.72-1.72-5.5-4.04H3.25v2.53A9.75 9.75 0 0 0 12 21.75Zm-5.5-7.91a5.86 5.86 0 0 1 0-3.68V7.63H3.25a9.75 9.75 0 0 0 0 8.75l3.25-2.54ZM12 6.12c1.43 0 2.72.49 3.74 1.47l2.8-2.8A9.32 9.32 0 0 0 12 2.25a9.75 9.75 0 0 0-8.75 5.38L6.5 10.17C7.28 7.84 9.45 6.12 12 6.12Z" /></svg>;
}

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none"><path d="M4 10h11M10 4l6 6-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
