"use client";

import { useState } from "react";
import { appPreview } from "@/content";
import data from "@/data/app-preview.json";
import { PenMark } from "@/components/ui/PenMark";
import { Sidebar, type PreviewView } from "@/components/dashboard/Sidebar";
import { BottomTabs } from "@/components/dashboard/BottomTabs";
import { DashboardBoard } from "@/components/dashboard/DashboardBoard";
import { ProgressRing } from "@/components/dashboard/ProgressRing";

const screens = appPreview.screens;
const subjects = data.subjects;

type TopicRecord = { name: string; done: number; total: number };

const topicsBySubject = data.topics as unknown as Record<string, TopicRecord[]>;

/**
 * Full-page, clickable static mock of the Y-Paper dashboard.
 * Design preview only — sample data, nothing is saved.
 */
export function PreviewApp() {
  const [view, setView] = useState<PreviewView>("dashboard");
  const [subjectId, setSubjectId] = useState<string>(subjects[0].id);
  const [topicSubject, setTopicSubject] = useState<string>(subjects[0].id);
  const [openScheme, setOpenScheme] = useState<string | null>(null);
  const [paused, setPaused] = useState(false);

  const subject = subjects.find((s) => s.id === subjectId) ?? subjects[0];
  const filterSubject =
    subjects.find((s) => s.id === topicSubject) ?? subjects[0];
  const subjectTopics = topicsBySubject[subject.id] ?? [];
  const filteredTopics = topicsBySubject[filterSubject.id] ?? [];

  return (
    <div className="flex min-h-dvh bg-blush">
      <Sidebar
        active={view}
        onNavigate={setView}
        className="sticky top-0 hidden h-dvh w-56 shrink-0 md:flex"
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-burgundy px-4 py-2 text-xs text-white sm:px-6">
          <p>
            <span className="font-semibold">{appPreview.badge}</span>
            {" — "}
            {appPreview.note}
          </p>
          <a
            href={appPreview.backLink.href}
            className="rounded-md px-1 py-1 underline underline-offset-2 hover:text-blush"
          >
            {appPreview.backLink.label}
          </a>
        </div>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-12">
          {view === "dashboard" && (
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {screens.dashboard.greeting}
              </h1>
              <p className="mt-1 text-sm text-burgundy/70">
                {screens.dashboard.subtitle}
              </p>
              <div className="mt-5">
                <DashboardBoard onResume={() => setView("timed")} />
              </div>
            </div>
          )}

          {view === "subjects" && (
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {screens.subjects.heading}
              </h1>
              <p className="mt-1 text-sm text-burgundy/70">
                {screens.subjects.sub}
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {subjects.map((subj) => (
                  <li key={subj.id}>
                    <button
                      type="button"
                      className="row-sweep sheet sheet--plain w-full p-5 text-left"
                      onClick={() => {
                        setSubjectId(subj.id);
                        setView("subject");
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-lg font-semibold">
                          {subj.name}
                        </span>
                        <span className="chip chip--outline">{subj.code}</span>
                      </div>
                      <div
                        className="mt-4 h-2 overflow-hidden rounded-full border border-blush-border bg-blush"
                        role="progressbar"
                        aria-valuenow={subj.progress}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label={subj.name}
                      >
                        <div
                          className="h-full rounded-full bg-burgundy"
                          style={{ width: `${subj.progress}%` }}
                        />
                      </div>
                      <p className="mt-3 text-sm text-burgundy/70">
                        {subj.topicsDone} / {subj.topicsTotal}{" "}
                        {screens.subject.statsLabel}
                      </p>
                      <p className="mt-1 text-sm">
                        <span className="text-burgundy/70">
                          {screens.subject.nextLabel}:{" "}
                        </span>
                        <span className="font-medium">{subj.next}</span>
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {view === "subject" && (
            <div>
              <button
                type="button"
                onClick={() => setView("subjects")}
                className="btn btn-ghost btn-sm -ml-2"
              >
                ← {screens.subject.backTo}
              </button>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-semibold tracking-tight">
                  {subject.name}
                </h1>
                <span className="chip chip--outline">{subject.code}</span>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm text-burgundy/70">
                <span>
                  <strong className="font-semibold text-burgundy">
                    {subject.topicsTotal}
                  </strong>{" "}
                  {screens.subject.statsLabel}
                </span>
                <span>
                  <strong className="font-semibold text-burgundy">
                    {subject.questionsTotal}
                  </strong>{" "}
                  {screens.subject.questionsLabel}
                </span>
                <span>
                  <strong className="font-semibold text-burgundy">
                    {subject.progress}%
                  </strong>{" "}
                  {screens.subject.progressLabel}
                </span>
              </div>

              <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_240px]">
                <div className="sheet overflow-hidden">
                  <h2 className="border-b border-blush-border py-3.5 pr-5 pl-12 sm:pl-14 text-sm font-semibold">
                    {screens.subject.topicsHeading}
                  </h2>
                  <ul>
                    {subjectTopics.slice(0, 5).map((t) => {
                      const pct = Math.round((t.done / t.total) * 100);
                      return (
                        <li
                          key={t.name}
                          className="row-sweep flex items-center justify-between gap-4 border-b border-blush-border py-3 pr-5 pl-12 last:border-b-0 sm:pl-14"
                        >
                          <span className="min-w-0 truncate text-sm font-medium">
                            {t.name}
                          </span>
                          <span className="flex shrink-0 items-center gap-3">
                            <span className="text-xs tabular-nums text-burgundy/70">
                              {t.done}/{t.total}
                            </span>
                            <span
                              className="h-1.5 w-20 overflow-hidden rounded-full border border-blush-border bg-blush"
                              aria-hidden="true"
                            >
                              <span
                                className="block h-full rounded-full bg-burgundy"
                                style={{ width: `${pct}%` }}
                              />
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="space-y-4">
                  <div className="sheet sheet--plain sheet--blush p-4">
                    <p className="text-xs font-semibold text-burgundy/70">
                      {screens.subject.nextLabel}
                    </p>
                    <p className="mt-1 font-semibold">{subject.next}</p>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm mt-4 w-full"
                      onClick={() => {
                        setTopicSubject(subject.id);
                        setView("topics");
                      }}
                    >
                      {screens.subject.openTopics}
                    </button>
                  </div>
                  <div className="sheet sheet--plain flex flex-col items-center gap-3 p-5">
                    <ProgressRing
                      value={subject.progress}
                      label={subject.name}
                      size={104}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === "topics" && (
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {screens.topics.heading}
              </h1>
              <p className="mt-1 text-sm text-burgundy/70">
                {screens.topics.sub}
              </p>

              <div
                role="group"
                aria-label={screens.topics.subjectFilterLabel}
                className="mt-5 flex flex-wrap gap-2.5"
              >
                {subjects.map((subj) => (
                  <button
                    key={subj.id}
                    type="button"
                    aria-pressed={topicSubject === subj.id}
                    onClick={() => {
                      setTopicSubject(subj.id);
                      setOpenScheme(null);
                    }}
                    className={`tab${
                      topicSubject === subj.id ? " tab--active" : ""
                    }`}
                  >
                    {subj.name}
                  </button>
                ))}
              </div>

              <div className="sheet mt-5 overflow-hidden">
                <ul>
                  {filteredTopics.map((t) => {
                    const complete = t.done === t.total;
                    const pct = Math.round((t.done / t.total) * 100);
                    return (
                      <li
                        key={t.name}
                        className="row-sweep border-b border-blush-border py-4 pr-5 pl-12 last:border-b-0 sm:pl-14"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 font-medium">
                              <span className="truncate">{t.name}</span>
                              {complete && (
                                <PenMark
                                  variant="tick"
                                  className="h-4 w-4 shrink-0"
                                />
                              )}
                            </p>
                            <p className="mt-0.5 text-xs text-burgundy/70">
                              {t.total} {screens.topics.questionsSuffix} ·{" "}
                              {t.done} {screens.topics.doneSuffix}
                            </p>
                          </div>
                          <span
                            className="hidden h-1.5 w-24 overflow-hidden rounded-full border border-blush-border bg-blush sm:block"
                            aria-hidden="true"
                          >
                            <span
                              className="block h-full rounded-full bg-burgundy"
                              style={{ width: `${pct}%` }}
                            />
                          </span>
                          <div className="flex shrink-0 gap-2">
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => setView("timed")}
                            >
                              {screens.topics.startCta}
                            </button>
                            <button
                              type="button"
                              aria-expanded={openScheme === t.name}
                              className="btn btn-secondary btn-sm"
                              onClick={() =>
                                setOpenScheme(
                                  openScheme === t.name ? null : t.name,
                                )
                              }
                            >
                              {screens.topics.schemeCta}
                            </button>
                          </div>
                        </div>
                        {openScheme === t.name && (
                          <p
                            className="mt-3 rounded-[10px] border border-blush-border bg-blush px-4 py-2.5 text-xs text-burgundy/70"
                            role="note"
                          >
                            {screens.topics.schemeNote}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}

          {view === "timed" && (
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight">
                    {screens.timed.heading}
                  </h1>
                  <p className="mt-1 text-sm text-burgundy/70">
                    {data.timed.subject} · {data.timed.paper}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-[10px] bg-burgundy px-3.5 py-2 text-sm font-semibold tabular-nums text-white">
                    {data.timed.timeLeft}
                  </span>
                  <button
                    type="button"
                    aria-pressed={paused}
                    onClick={() => setPaused((p) => !p)}
                    className={`btn btn-sm ${
                      paused ? "btn-primary" : "btn-secondary"
                    }`}
                  >
                    {screens.timed.pauseCta}
                  </button>
                </div>
              </div>

              <div className="sheet mt-5 py-5 pr-5 pl-12 sm:py-6 sm:pr-6 sm:pl-14">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-burgundy/70">
                  <span>
                    {screens.timed.questionOf} {data.timed.questionNo}{" "}
                    {screens.timed.of} {data.timed.questionTotal}
                  </span>
                  <span>
                    · {data.timed.marks} {screens.timed.marks}
                  </span>
                  <span className="chip">{data.timed.topic}</span>
                </div>

                <p className="mt-4 leading-relaxed">{data.timed.question}</p>

                <div className="mt-5">
                  <p className="text-xs font-semibold text-burgundy/70">
                    {screens.timed.answerLabel}
                  </p>
                  <div className="mt-2 rounded-[10px] border border-blush-border bg-blush px-4 py-3">
                    <div className="flex h-9 items-end border-b border-blush-border">
                      <span className="font-hand text-xl leading-none">
                        {data.timed.sampleAnswer}
                      </span>
                    </div>
                    <div className="h-9 border-b border-blush-border" />
                    <div className="h-9 border-b border-blush-border" />
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-blush-border pt-4">
                  <div className="flex items-center gap-3">
                    <PenMark variant="tick" className="h-6 w-6" />
                    <div>
                      <p className="text-xs font-medium text-burgundy/70">
                        {screens.timed.markingLabel} ·{" "}
                        {screens.timed.markingNote}
                      </p>
                      <p className="font-hand text-xl leading-tight font-bold">
                        {screens.timed.correctNote}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="btn btn-secondary btn-sm">
                      {screens.timed.prevCta}
                    </button>
                    <button type="button" className="btn btn-primary btn-sm">
                      {screens.timed.nextCta}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === "tools" && (
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">
                {screens.tools.heading}
              </h1>
              <p className="mt-1 text-sm text-burgundy/70">
                {screens.tools.sub}
              </p>
              <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {screens.tools.items.map((name) => (
                  <li key={name} className="sheet sheet--plain p-5">
                    <div className="flex items-start justify-between gap-3">
                      <span className="font-medium">{name}</span>
                      <span className="chip chip--outline">
                        {screens.tools.previewChip}
                      </span>
                    </div>
                    <PenMark variant="underline" className="mt-3 h-3 w-20" />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </main>
      </div>

      <BottomTabs active={view} onNavigate={setView} />
    </div>
  );
}
