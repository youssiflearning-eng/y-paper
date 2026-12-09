"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { RequireUser, Splash } from "@/components/AppShell";
import { Glass, MintStage } from "@/components/Glass";
import { InkCanvas } from "@/components/InkCanvas";
import { PaperPage as RealPaperPage } from "@/components/PaperPage";
import { EraserIcon, PenIcon, UndoIcon, ZoomIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { findPaperBySlug } from "@/lib/catalogue";
import { pageToPng, strokesToPng } from "@/lib/renderInk";
import { paperFiles, readerHref } from "@/lib/paperLinks";
import { answerHeight, questionsForPage } from "@/lib/questions";
import { useStore, type MarkedRecord, type Stroke } from "@/lib/store";
import type { MarkResult } from "@/lib/marking";

const PAPER_ZOOM = [1, 1.25, 1.5];

function WorkspaceInner() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { user, ready, creditsLeft, resetLabel, countdownLabel, spendCredit, addMarked, saveInk, getInk, getMarked, setContinue } = useStore();

  const paper = findPaperBySlug(decodeURIComponent(String(params.slug)));
  const startPage = Number(search.get("page") ?? 1);
  const [page, setPage] = useState(Number.isFinite(startPage) ? Math.min(Math.max(1, startPage), paper?.pages ?? 1) : 1);
  const [pageCount, setPageCount] = useState(paper?.pages ?? 1);
  const [pdfCanvas, setPdfCanvas] = useState<HTMLCanvasElement | null>(null);
  const [pdfDown, setPdfDown] = useState(false);
  const hasPdf = Boolean(paper && paperFiles(paper)) && !pdfDown;
  const [strokes, setStrokes] = useState<Stroke[]>([]);
  const [tool, setTool] = useState<"pen" | "eraser">("pen");
  const [zoomIdx, setZoomIdx] = useState(0);
  const [mode, setMode] = useState<"idle" | "confirm" | "marking" | "failed">("idle");
  const [failure, setFailure] = useState<{ title: string; text: string; retryable: boolean } | null>(null);
  const [progress, setProgress] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [writing, setWriting] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  const questions = useMemo(() => (paper ? questionsForPage(paper, page) : []), [paper, page]);
  const marked = paper ? getMarked(paper.id, page) : undefined;

  useEffect(() => {
    if (!paper) return;
    setStrokes(getInk(paper.id, page));
    setContinue({ paperId: paper.id, page });
    stageRef.current?.scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper?.id, page]);

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    cancelAnimationFrame(rafRef.current);
  }, []);

  if (!paper) {
    return (
      <div style={{ padding: 48 }}>
        <h1 className="page-title">That paper is not in the catalogue</h1>
        <p className="muted" style={{ marginTop: 8 }}>
          Choose a paper from the library and it will open here.
        </p>
        <Link href="/papers" className="btn btn-solid" style={{ marginTop: 20 }}>
          Choose a paper
        </Link>
      </div>
    );
  }

  const hasInk = strokes.length > 0;
  const commit = (next: Stroke[]) => {
    setStrokes(next);
    saveInk(paper.id, page, next);
  };

  const onStrokeEnd = () => {
    setSaveState("saving");
    setWriting(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSaveState("saved");
      setWriting(false);
    }, 1200);
  };

  const openConfirm = () => {
    if (mode === "marking") return;
    setMode("confirm");
    // on a phone the panel sits below the paper, so bring it into view
    if (typeof window !== "undefined" && window.matchMedia("(max-width: 900px)").matches) {
      setTimeout(() => {
        document.querySelector(".confirm")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
  };

  const runMarking = async () => {
    if (mode === "marking") return;
    if (creditsLeft === 0) {
      setFailure({
        title: "No credits left today",
        text: `New credits arrive at ${resetLabel}, in ${countdownLabel}. Writing stays free.`,
        retryable: false,
      });
      setMode("failed");
      return;
    }

    setMode("marking");
    setProgress(0.12);

    const image = hasPdf ? pageToPng(pdfCanvas, strokes) : strokesToPng(strokes);
    if (!image) {
      setFailure({ title: "Nothing to send", text: "The page could not be read. Try writing one more line.", retryable: true });
      setMode("failed");
      return;
    }

    try {
      const response = await fetch("/api/mark", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          paper: {
            code: paper.code,
            subject: paper.subjectName,
            session: paper.sessionLabel,
            number: paper.paper,
            variant: paper.variant,
          },
          page,
          image,
          // on a real paper the questions are printed on the page itself, so the
          // marking model reads them off the image
          questions: hasPdf
            ? []
            : questions.map((q, i) => ({
                number: q.number ?? i + 1,
                title: q.title,
                prompt: q.prompt,
                marks: q.marks,
                scheme: q.scheme.map((line) => line.text),
                options: q.options,
              })),
        }),
      });

      const payload = (await response.json()) as {
        result?: MarkResult;
        error?: string;
        message?: string;
      };

      if (!response.ok || !payload.result) {
        setProgress(0);
        setFailure({
          title: payload.error === "marking_not_configured" ? "Marking is not switched on yet" : "That did not work",
          text:
            payload.message ??
            "The page was not marked. Nothing was charged, and your writing is safe.",
          retryable: payload.error !== "marking_not_configured",
        });
        setMode("failed");
        return;
      }

      // the credit is taken only once a real marked page comes back
      const charged = await spendCredit(`${paper.code}, page ${page} marked`);
      if (!charged) {
        setFailure({
          title: "No credits left today",
          text: `New credits arrive at ${resetLabel}, in ${countdownLabel}.`,
          retryable: false,
        });
        setMode("failed");
        return;
      }

      setProgress(1);
      const record: MarkedRecord = {
        id: `${params.slug}-${page}`,
        paperId: paper.id,
        page,
        result: payload.result,
        createdAt: Date.now(),
      };
      await addMarked(record);
      saveInk(paper.id, page, strokes);
      router.push(`/marked/${record.id}`);
    } catch {
      setProgress(0);
      setFailure({
        title: "The marking service could not be reached",
        text: "Nothing was charged. Your writing is saved, so you can press Mark again when the connection is back.",
        retryable: true,
      });
      setMode("failed");
    }
  };

  const goPage = (n: number) => {
    const next = Math.min(pageCount, Math.max(1, n));
    setPage(next);
    setMode("idle");
    router.replace(`/paper/${params.slug}?page=${next}`, { scroll: false });
  };

  const MarkButton = ({ block }: { block?: boolean }) => (
    <button
      type="button"
      className={`btn ${hasInk ? "btn-solid" : "btn-mint-quiet"} ${block ? "btn-block" : ""}`}
      disabled={!hasInk}
      onClick={openConfirm}
    >
      <span className="only-desktop">Mark this page · 1 credit</span>
      <span className="only-phone">Mark · 1 credit</span>
    </button>
  );

  return (
    <div className="ws">
      <header className="ws-bar">
        <Link href="/dashboard" className="ws-bar__logo" aria-label="Dashboard">
          <Logo height={26} />
        </Link>
        <span className="ws-bar__name only-desktop">
          {paper.subjectName} {paper.code} · {paper.sessionLabel}
        </span>
        <span className="ws-bar__name only-phone">
          {paper.code} · page {page}
        </span>
        {readerHref(paper) && (
          <Link className="ws-bar__paper only-desktop" href={readerHref(paper) as string}>
            The paper ↗
          </Link>
        )}
        <span className="ws-bar__meta only-desktop">
          Page {page} of {pageCount} ·{" "}
          {marked ? (
            <>marked {new Date(marked.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</>
          ) : saveState === "saving" ? (
            <span className="ws-bar__saved">
              <span className="ws-bar__dot" aria-hidden />
              Saving…
            </span>
          ) : (
            "saved"
          )}
        </span>

        <div className="ws-bar__right">
          <span className="credit-pill rim-surface liquid" style={{ borderRadius: 999 }}>
            <span className="dots dots--sm" aria-hidden>
              {[1, 2, 3, 4, 5].map((n) => (
                <span key={n} className={`dot ${n <= creditsLeft ? "is-filled" : ""}`} />
              ))}
            </span>
            <span className="credit-pill__text only-desktop">{creditsLeft} of 5 left today</span>
            <span className="credit-pill__text only-phone">{creditsLeft} of 5</span>
          </span>
          {marked ? (
            <Link href={`/marked/${params.slug}-${page}`} className="btn btn-solid">
              See corrections
            </Link>
          ) : (
            <MarkButton />
          )}
        </div>
      </header>

      <div className={`ws-body ${mode !== "idle" ? "has-panel" : ""}`}>
        <nav className="ws-pages" aria-label="Pages">
          {Array.from({ length: pageCount }).map((_, i) => {
            const n = i + 1;
            const m = getMarked(paper.id, n);
            const ratio = m ? m.result.total / Math.max(1, m.result.available) : null;
            return (
              <button
                key={n}
                type="button"
                className={`thumb ${page === n ? "is-active" : ""}`}
                onClick={() => goPage(n)}
                aria-label={`Page ${n}`}
                aria-current={page === n}
              >
                {n}
                <span className="thumb__lines" aria-hidden />
                {m && (
                  <span className={`thumb__chip ${ratio !== null && ratio < 0.5 ? "is-red" : ""}`}>
                    {m.result.total}/{m.result.available}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="ws-stage" ref={stageRef}>
          <div className="ws-paper" style={{ width: `min(${720 * PAPER_ZOOM[zoomIdx]}px, 100%)` }}>
            {hasPdf ? (
              <div className="ws-realpage">
                <RealPaperPage
                  paper={paper}
                  page={page}
                  label={`${paper.code} page ${page}`}
                  onPages={(n) => {
                    setPageCount(n);
                    setPage((current) => Math.min(current, n));
                  }}
                  onCanvas={setPdfCanvas}
                  onFail={() => setPdfDown(true)}
                />
              </div>
            ) : (
              <div className="ws-paper__inner">
                <div className="ws-paper__head">
                  <span>
                    {paper.subjectName} {paper.code} · {paper.sessionLabel}
                  </span>
                  <span>
                    Page {page} of {pageCount}
                  </span>
                </div>

                {questions.map((q, i) => (
                  <div className="ws-q" key={`${q.id}-${i}`}>
                    <p className="ws-q__prompt">
                      Question {q.number} ({q.marks} {q.marks === 1 ? "mark" : "marks"})
                    </p>
                    <p className="ws-q__text">{q.prompt}</p>
                    {q.options && (
                      <ul className="ws-q__options">
                        {q.options.map((o) => (
                          <li key={o}>{o}</li>
                        ))}
                      </ul>
                    )}
                    <div className="ws-q__answer" data-q-answer={i} style={{ height: answerHeight(q) }} />
                  </div>
                ))}

                <p className="ws-foot" style={{ marginTop: 18, fontSize: 9.5, color: "var(--indigo-60)" }}>
                  This paper has no file linked, so this is a blank answer sheet in its place.
                </p>
              </div>
            )}

            <InkCanvas
              strokes={strokes}
              onChange={commit}
              tool={tool}
              disabled={!!marked || mode === "marking" || mode === "confirm"}
              onStrokeEnd={onStrokeEnd}
            />
          </div>
        </div>

        {mode === "idle" ? (
          <aside className="ws-tools liquid" aria-label="Tools">
            <button
              type="button"
              className={`tool ${tool === "pen" ? "is-active" : ""}`}
              onClick={() => setTool("pen")}
              aria-pressed={tool === "pen"}
            >
              <span className="tool__icon">
                <PenIcon />
              </span>
              PEN
            </button>
            <button
              type="button"
              className={`tool ${tool === "eraser" ? "is-active" : ""}`}
              onClick={() => setTool("eraser")}
              aria-pressed={tool === "eraser"}
            >
              <span className="tool__icon">
                <EraserIcon />
              </span>
              ERASER
            </button>
            <button
              type="button"
              className="tool"
              onClick={() => commit(strokes.slice(0, -1))}
              disabled={!strokes.length}
            >
              <span className="tool__icon">
                <UndoIcon />
              </span>
              UNDO
            </button>
            <button
              type="button"
              className={`tool ${zoomIdx > 0 ? "is-active" : ""}`}
              onClick={() => setZoomIdx((z) => (z + 1) % PAPER_ZOOM.length)}
            >
              <span className="tool__icon">
                <ZoomIcon />
              </span>
              ZOOM {PAPER_ZOOM[zoomIdx]}×
            </button>
          </aside>
        ) : (
          <aside className="confirm" aria-live="polite">
            <MintStage className="confirm__stage" circle={{ x: -18, y: -24, size: 92 }}>
            {mode === "confirm" ? (
              <Glass tone="light" radius={14} bend={26} className="confirm__card">
                <p className="confirm__title">Mark this page?</p>
                <p className="confirm__text">Page {page} will be marked once. This uses 1 credit.</p>
                <div className="confirm__counts">
                  <div className="confirm__count">
                    Now
                    <b>{creditsLeft} left</b>
                  </div>
                  <div className="confirm__count">
                    After
                    <b>{Math.max(0, creditsLeft - 1)} left</b>
                  </div>
                </div>
                <p className="confirm__note">
                  You will not be able to change this page&rsquo;s marks. If marking fails, your credit comes back.
                </p>
                <div className="confirm__actions">
                  <button
                    type="button"
                    className="btn btn-solid confirm__mark"
                    onClick={runMarking}
                    disabled={creditsLeft === 0}
                  >
                    Mark · 1 credit
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => setMode("idle")}>
                    Not yet
                  </button>
                </div>
                {creditsLeft === 0 && (
                  <p className="confirm__note" style={{ color: "var(--red)" }}>
                    You have no credits left today. Marking resumes at 00:00.
                  </p>
                )}
              </Glass>
            ) : mode === "failed" && failure ? (
              <Glass tone="light" radius={14} bend={26} className="confirm__card">
                <p className="confirm__title">{failure.title}</p>
                <p className="confirm__text">{failure.text}</p>
                <div className="confirm__actions">
                  {failure.retryable && (
                    <button type="button" className="btn btn-solid" onClick={runMarking}>
                      Try again
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setFailure(null);
                      setMode("idle");
                    }}
                  >
                    {failure.retryable ? "Keep writing" : "Close"}
                  </button>
                </div>
              </Glass>
            ) : (
              <Glass tone="light" radius={14} bend={26} className="confirm__card">
                <div className="waiting">
                  <p className="waiting__title">
                    Reading your writing
                    <span className="waiting__dots" aria-hidden>
                      <i />
                      <i />
                      <i />
                    </span>
                  </p>
                  <p className="waiting__text">Checking each answer, one line at a time. This takes about 10 to 20 seconds.</p>
                  <div className="waiting__line">
                    <span style={{ width: `${Math.round(progress * 100)}%` }} />
                  </div>
                  <p className="waiting__held">Nothing charged until it comes back</p>
                </div>
              </Glass>
            )}
            </MintStage>
          </aside>
        )}
      </div>

      <div className={`ws-phone-tools ${writing ? "is-writing" : ""}`} aria-label="Tools">
        <button type="button" className={`tool ${tool === "pen" ? "is-active" : ""}`} onClick={() => setTool("pen")}>
          <PenIcon size={13} /> Pen
        </button>
        <button
          type="button"
          className={`tool ${tool === "eraser" ? "is-active" : ""}`}
          onClick={() => setTool("eraser")}
        >
          <EraserIcon size={13} /> Eraser
        </button>
        <button type="button" className="tool" onClick={() => commit(strokes.slice(0, -1))}>
          <UndoIcon size={13} /> Undo
        </button>
        <button type="button" className={`tool ${zoomIdx > 0 ? "is-active" : ""}`} onClick={() => setZoomIdx((z) => (z + 1) % PAPER_ZOOM.length)}>
          <ZoomIcon size={13} /> Zoom
        </button>
      </div>

      <div className="ws-phone-bar">
        {marked ? (
          <Link href={`/marked/${params.slug}-${page}`} className="btn btn-solid">
            See your corrections
          </Link>
        ) : (
          <button type="button" className={`btn ${hasInk ? "btn-solid" : "btn-mint-quiet"}`} disabled={!hasInk} onClick={openConfirm}>
            Mark this page · 1 credit
          </button>
        )}
        <p className="ws-phone-bar__note">{creditsLeft} left today. Writing is free.</p>
      </div>
    </div>
  );
}

export default function PaperPage() {
  return (
    <RequireUser>
      <Suspense fallback={<Splash />}>
        <WorkspaceInner />
      </Suspense>
    </RequireUser>
  );
}
