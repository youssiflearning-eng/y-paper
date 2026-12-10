"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RequireUser, Splash } from "@/components/AppShell";
import { Glass, MintStage } from "@/components/Glass";
import { InkCanvas } from "@/components/InkCanvas";
import { PaperPage as RealPaperPage } from "@/components/PaperPage";
import { EraserIcon, HandIcon, PenIcon, TextIcon, UndoIcon, ZoomIcon } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { findPaperBySlug, paperSlug } from "@/lib/catalogue";
import { TEXT_SIZE } from "@/lib/hand";
import { pageToPng, strokesToPng } from "@/lib/renderInk";
import { markSchemeText } from "@/lib/markScheme";
import { OWNER_PAYS } from "@/lib/owner";
import { paperFiles, readerHref } from "@/lib/paperLinks";
import { answerHeight, questionsForPage } from "@/lib/questions";
import { useStore, type MarkedRecord, type Stroke } from "@/lib/store";
import type { MarkResult } from "@/lib/marking";

const PAPER_ZOOM = [1, 1.25, 1.5];

type Tool = "pen" | "eraser" | "text" | "move";

function WorkspaceInner() {
  const params = useParams<{ slug: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const {
    user,
    ready,
    creditsLeft,
    unlimited,
    resetLabel,
    countdownLabel,
    getIdToken,
    applyCredits,
    syncCredits,
    addMarked,
    saveInk,
    getInk,
    getMarked,
    setContinue,
  } = useStore();

  const paper = findPaperBySlug(decodeURIComponent(String(params.slug)));
  const askedPage = Number(search.get("page") ?? 1);
  const startPage = Number.isFinite(askedPage) ? Math.max(1, askedPage) : 1;

  // every page of the paper is on the same sheet of glass, one under the other:
  // you scroll the paper, and the page you are looking at is the page you mark
  const [page, setPage] = useState(startPage);
  const [pageCount, setPageCount] = useState(paper?.pages ?? 1);
  const [canvases, setCanvases] = useState<Record<number, HTMLCanvasElement | null>>({});
  const [pdfDown, setPdfDown] = useState(false);
  const hasPdf = Boolean(paper && paperFiles(paper)) && !pdfDown;
  const [edited, setEdited] = useState<Record<number, Stroke[]>>({});
  const [tool, setTool] = useState<Tool>("pen");
  const [zoomIdx, setZoomIdx] = useState(0);
  const [mode, setMode] = useState<"idle" | "confirm" | "marking" | "failed">("idle");
  const [failure, setFailure] = useState<{
    title: string;
    text: string;
    retryable: boolean;
    /** a short code, so a report says exactly what happened */
    detail?: string;
  } | null>(null);
  const [progress, setProgress] = useState(0);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState<{ page: number; x: number; y: number; value: string } | null>(null);
  const [paperWidth, setPaperWidth] = useState(720);
  const [ratio, setRatio] = useState(1.414);
  // only the sheets around you are drawn: a twenty page paper stays light, and
  // the pages you have left keep their place in the scroll
  const [drawn, setDrawn] = useState<Set<number>>(() => new Set([startPage - 1, startPage, startPage + 1]));

  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const stackRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const jumped = useRef(false);

  const inkFor = useCallback(
    (n: number) => (edited[n] ?? (paper ? getInk(paper.id, n) : [])),
    [edited, getInk, paper],
  );

  const questions = useMemo(() => (paper ? questionsForPage(paper, page) : []), [paper, page]);
  const marked = paper ? getMarked(paper.id, page) : undefined;
  const strokes = inkFor(page);
  const hasInk = strokes.length > 0;

  const bumpSave = () => {
    setSaveState("saving");
    setWriting(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setSaveState("saved");
      setWriting(false);
    }, 1200);
  };

  const commit = (n: number, next: Stroke[]) => {
    if (!paper) return;
    setEdited((prev) => ({ ...prev, [n]: next }));
    saveInk(paper.id, n, next);
  };

  // the bar moves while the answer is being worked out. It is driven by the
  // clock, not by hopes: it creeps towards 92% and only the real answer finishes
  // it, so it never sits still and never lies about being done.
  useEffect(() => {
    if (mode !== "marking") return;
    const started = Date.now();
    const id = setInterval(() => {
      const elapsed = Date.now() - started;
      // fast at first, slower as it goes, always forward
      const target = 0.92 * (1 - Math.exp(-elapsed / 9_000));
      setProgress((was) => (target > was ? target : was));
    }, 180);
    return () => clearInterval(id);
  }, [mode]);

  // read the paper's own mark scheme while the student is still writing, so the
  // moment they press Mark the scheme is already in hand and the page does not
  // wait on a PDF download first
  useEffect(() => {
    if (!paper || !paperFiles(paper)?.ms) return;
    void markSchemeText(paperSlug(paper));
  }, [paper]);

  // the width of a page on screen, so a typed answer is the same size whether it
  // is typed or written
  useEffect(() => {
    const el = stackRef.current;
    if (!el) return;
    const read = () => setPaperWidth(Math.max(240, Math.round(el.clientWidth)));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasPdf, pageCount]);

  // which page is in front of you: the one filling most of the window
  useEffect(() => {
    const root = stageRef.current;
    if (!root || typeof IntersectionObserver === "undefined") return;
    const seen = new Map<number, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const n = Number((entry.target as HTMLElement).dataset.page ?? 0);
          seen.set(n, entry.isIntersecting ? entry.intersectionRatio : 0);
        }
        let best = 0;
        let bestRatio = 0;
        seen.forEach((ratio, n) => {
          if (ratio > bestRatio) {
            bestRatio = ratio;
            best = n;
          }
        });
        if (best && bestRatio > 0.15) setPage((current) => (current === best ? current : best));
      },
      { root, threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
    );
    for (const el of Object.values(pageRefs.current)) if (el) io.observe(el);
    return () => io.disconnect();
  }, [pageCount, hasPdf, zoomIdx]);

  useEffect(() => {
    setDrawn((prev) => {
      const next = new Set<number>();
      for (let n = page - 1; n <= page + 2; n++) if (n >= 1 && n <= pageCount) next.add(n);
      if (next.size === prev.size && [...next].every((n) => prev.has(n))) return prev;
      return next;
    });
  }, [page, pageCount]);

  useEffect(() => {
    if (!paper) return;
    setContinue({ paperId: paper.id, page });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper?.id, page]);

  // open where the link said: the paper starts at that page, still scrollable
  useEffect(() => {
    if (jumped.current || startPage <= 1) return;
    const el = pageRefs.current[startPage];
    if (!el) return;
    jumped.current = true;
    el.scrollIntoView({ block: "start" });
  }, [startPage, pageCount]);

  useEffect(
    () => () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    },
    [],
  );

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

  const onStrokeEnd = () => bumpSave();

  const placeText = (n: number) => (p: { x: number; y: number }) => {
    setTool("text");
    setDraft({ page: n, x: p.x, y: p.y, value: "" });
  };

  const commitDraft = () => {
    if (!draft) return;
    const text = draft.value.trim();
    const where = draft;
    setDraft(null);
    if (!text) return;
    // one object, drawn in the same hand as the pen
    commit(where.page, [
      ...inkFor(where.page),
      { q: 0, w: 0.006, points: [{ x: where.x, y: where.y, p: 0.6 }], t: { text, size: TEXT_SIZE } },
    ]);
    bumpSave();
  };

  const openConfirm = () => {
    if (mode === "marking") return;
    setMode("confirm");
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
    setProgress(0.06);
    const began = Date.now();

    const base = canvases[page] ?? null;
    const image = hasPdf ? pageToPng(base, strokes) : strokesToPng(strokes);
    if (!image) {
      setFailure({ title: "Nothing to send", text: "The page could not be read. Try writing one more line.", retryable: true });
      setMode("failed");
      return;
    }

    // the scheme this paper was actually marked against, if we can read it
    setProgress(0.25);
    const scheme = paperFiles(paper)?.ms ? await markSchemeText(paperSlug(paper)) : "";
    setProgress(0.45);

    let token = await getIdToken();

    const send = async (bearerToken: string | null) =>
      fetch("/api/mark", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(bearerToken ? { authorization: `Bearer ${bearerToken}` } : {}),
        },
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
          markScheme: scheme,
          // on a real paper the questions are printed on the page itself, so the
          // marking model reads them off the image and matches them to the scheme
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

    try {
      let response = await send(token);
      // an expired or unreadable token gets one fresh one, never a wall
      if (response.status === 401) {
        const fresher = await getIdToken(true);
        if (fresher && fresher !== token) {
          token = fresher;
          response = await send(token);
        }
      }

      const payload = (await response.json()) as {
        result?: MarkResult;
        error?: string;
        message?: string;
        credits?: number | "unlimited";
        counted?: "owner" | "charged" | "unverified";
        attempts?: string[];
      };

      if (!response.ok || !payload.result) {
        // let the progress be seen: a card that appears in 300ms and says "did
        // not work" reads as a broken button, not as an answer that was tried
        const shown = Date.now() - began;
        if (shown < 900) await new Promise((done) => setTimeout(done, 900 - shown));
        setProgress(0);
        setFailure({
          title:
            payload.error === "marking_not_configured"
              ? "Marking is not switched on yet"
              : payload.error === "no_credits"
                ? "No credits left today"
                : payload.error === "sign_in_required"
                  ? "Marking could not confirm your account"
                  : "That did not work",
          text: payload.message ?? "The page was not marked. Nothing was charged, and your writing is safe.",
          detail: `${response.status} · ${payload.error ?? "unknown"}${
            payload.attempts?.length ? ` · ${payload.attempts.join(" | ")}` : ""
          }`,
          retryable: !["marking_not_configured", "no_credits"].includes(payload.error ?? ""),
        });
        setMode("failed");
        return;
      }

      // the server already took the credit for this page; the number it sends
      // back is the truth, so the pill never drifts from the record
      // A marked page costs one credit, and it must be visible at once: the
      // server's number when it has one, otherwise one less than now. It is
      // written down as well, so the drop survives a reload.
      const charged = payload.counted === "charged" || (payload.counted === "owner" && OWNER_PAYS);
      if (typeof payload.credits === "number") {
        await syncCredits(payload.credits);
      } else if (charged) {
        await syncCredits(Math.max(0, creditsLeft - 1));
      }

      setProgress(1);
      const record: MarkedRecord = {
        id: `${params.slug}-${page}`,
        paperId: paper.id,
        page,
        result: payload.result,
        createdAt: Date.now(),
      };
      void addMarked(record);
      saveInk(paper.id, page, strokes);
      // let the bar reach the end and say so, then open the corrections on its own
      await new Promise((done) => setTimeout(done, 560));
      router.push(`/marked/${record.id}?counted=${payload.counted ?? ""}`);
    } catch {
      setProgress(0);
      setFailure({
        title: "y-Paper's AI could not be reached",
        text: "Nothing was charged. Your writing is saved, so you can press Mark again when the connection is back.",
        retryable: true,
      });
      setMode("failed");
    }
  };

  const MarkButton = ({ block }: { block?: boolean }) => (
    <button
      type="button"
      className={`btn ${hasInk ? "btn-solid" : "btn-mint-quiet"} ${block ? "btn-block" : ""}`}
      disabled={!hasInk}
      onClick={openConfirm}
    >
      <span className="only-desktop">Mark page {page} · 1 credit</span>
      <span className="only-phone">Mark · 1 credit</span>
    </button>
  );

  const pages = Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1);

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
        {paperFiles(paper)?.ms && (
          <a
            className="ws-bar__paper only-desktop"
            href={`/api/paper-file/${paperSlug(paper)}?type=ms`}
            target="_blank"
            rel="noreferrer"
          >
            Mark scheme ↗
          </a>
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
            <span className="credit-pill__text only-desktop">
              {unlimited ? "Unlimited · owner" : `${creditsLeft} of 5 left today`}
            </span>
            <span className="credit-pill__text only-phone">{unlimited ? "Unlimited" : `${creditsLeft} of 5`}</span>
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
        <div className="ws-stage" ref={stageRef}>
          <div className="ws-stack" ref={stackRef} style={{ width: `min(${720 * PAPER_ZOOM[zoomIdx]}px, 100%)` }}>
            {pages.map((n) => {
              const pageInk = inkFor(n);
              const pageMarked = getMarked(paper.id, n);
              return (
                <div
                  key={n}
                  className={`ws-paper ${pageMarked ? "is-marked" : ""}`}
                  data-page={n}
                  ref={(el) => {
                    pageRefs.current[n] = el;
                  }}
                >
                  {hasPdf ? (
                    <div className="ws-realpage">
                      {drawn.has(n) ? (
                        <RealPaperPage
                          paper={paper}
                          page={n}
                          ratioHint={ratio}
                          label={`${paper.code} page ${n}`}
                          onPages={(count) => {
                            setPageCount(count);
                            setPage((current) => Math.min(current, count));
                          }}
                          onRatio={setRatio}
                          onCanvas={(canvas) =>
                            setCanvases((prev) => (prev[n] === canvas ? prev : { ...prev, [n]: canvas }))
                          }
                          onFail={() => setPdfDown(true)}
                        />
                      ) : (
                        <div className="pdfpage pdfpage--wait" style={{ aspectRatio: `1 / ${ratio}` }} aria-hidden>
                          <div className="pdfpage__veil">
                            <span className="pdfpage__sheet" />
                            <span className="pdfpage__sheet" />
                            <span className="pdfpage__sheet" />
                            <span className="pdfpage__sheet" />
                            <span className="pdfpage__sheet" />
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="ws-paper__inner">
                      <div className="ws-paper__head">
                        <span>
                          {paper.subjectName} {paper.code} · {paper.sessionLabel}
                        </span>
                        <span>
                          Page {n} of {pageCount}
                        </span>
                      </div>

                      {questionsForPage(paper, n).map((q, i) => (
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
                    strokes={pageInk}
                    onChange={(next) => commit(n, next)}
                    tool={tool === "move" ? "pen" : tool}
                    disabled={tool === "move" || !!pageMarked || mode === "marking" || mode === "confirm"}
                    onStrokeEnd={onStrokeEnd}
                    onPlaceText={placeText(n)}
                  />

                  {draft?.page === n && (
                    <form
                      className="ws-textedit"
                      style={{
                        left: `${Math.min(draft.x, 0.48) * 100}%`,
                        top: `${Math.min(draft.y, 0.9) * 100}%`,
                        width: `${Math.round(paperWidth * 0.5)}px`,
                      }}
                      onSubmit={(e) => {
                        e.preventDefault();
                        commitDraft();
                      }}
                    >
                      <input
                        autoFocus
                        className="ws-textedit__input"
                        style={{ fontSize: `${Math.round(paperWidth * TEXT_SIZE)}px` }}
                        value={draft.value}
                        onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setDraft(null);
                        }}
                        onBlur={commitDraft}
                        placeholder="Type your answer"
                        aria-label={`Type an answer on page ${n}`}
                      />
                      <span className="ws-textedit__hint">Enter to place it</span>
                    </form>
                  )}
                </div>
              );
            })}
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
              className={`tool ${tool === "text" ? "is-active" : ""}`}
              onClick={() => setTool("text")}
              aria-pressed={tool === "text"}
            >
              <span className="tool__icon">
                <TextIcon />
              </span>
              TEXT
            </button>
            <button
              type="button"
              className={`tool ${tool === "move" ? "is-active" : ""}`}
              onClick={() => setTool("move")}
              aria-pressed={tool === "move"}
              title="Scroll the paper without marking it"
            >
              <span className="tool__icon">
                <HandIcon />
              </span>
              MOVE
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
              onClick={() => commit(page, strokes.slice(0, -1))}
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
                <p className="confirm__title">Mark page {page}?</p>
                <p className="confirm__text">
                  Page {page} will be marked once, against this paper&rsquo;s own mark scheme.{" "}
                  {unlimited ? "The owner account is not counted." : "This uses 1 credit."}
                </p>
                <div className="confirm__counts">
                  <div className="confirm__count">
                    Now
                    <b>{unlimited ? "Unlimited" : `${creditsLeft} left`}</b>
                  </div>
                  <div className="confirm__count">
                    After
                    <b>{unlimited ? "Unlimited" : `${Math.max(0, creditsLeft - 1)} left`}</b>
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
                  disabled={!unlimited && creditsLeft === 0}
                >
                    Mark · 1 credit
                  </button>
                  <button type="button" className="btn btn-outline" onClick={() => setMode("idle")}>
                    Not yet
                  </button>
                </div>
                {!unlimited && creditsLeft === 0 && (
                  <p className="confirm__note" style={{ color: "var(--red)" }}>
                    You have no credits left today. Marking resumes at 00:00.
                  </p>
                )}
              </Glass>
            ) : mode === "failed" && failure ? (
              <Glass tone="light" radius={14} bend={26} className="confirm__card">
                <p className="confirm__title">{failure.title}</p>
                <p className="confirm__text">{failure.text}</p>
                {failure.detail && <p className="confirm__detail">{failure.detail}</p>}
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
                    y-Paper&rsquo;s AI is reading your page
                    <span className="waiting__dots" aria-hidden>
                      <i />
                      <i />
                      <i />
                    </span>
                  </p>
                  <p className="waiting__text">
                    {progress >= 0.98
                      ? "Marked. Opening your corrections\u2026"
                      : progress < 0.34
                      ? "Reading what you wrote on this page."
                      : progress < 0.62
                        ? "Opening this paper\u2019s own mark scheme."
                        : progress < 0.86
                          ? "Checking each answer against the scheme, line by line."
                          : "Almost there \u2014 tidying your corrections."}
                  </p>
                  <div
                    className="waiting__line"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress * 100)}
                  >
                    <span style={{ width: `${Math.round(progress * 100)}%` }}>
                      <b aria-hidden />
                    </span>
                  </div>
                  <p className="waiting__held">
                    {Math.round(progress * 100)}% \u00b7 nothing charged until it comes back
                  </p>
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
        <button type="button" className={`tool ${tool === "text" ? "is-active" : ""}`} onClick={() => setTool("text")}>
          <TextIcon size={13} /> Text
        </button>
        <button type="button" className={`tool ${tool === "move" ? "is-active" : ""}`} onClick={() => setTool("move")}>
          <HandIcon size={13} /> Move
        </button>
        <button
          type="button"
          className={`tool ${tool === "eraser" ? "is-active" : ""}`}
          onClick={() => setTool("eraser")}
        >
          <EraserIcon size={13} /> Eraser
        </button>
        <button type="button" className="tool" onClick={() => commit(page, strokes.slice(0, -1))}>
          <UndoIcon size={13} /> Undo
        </button>
        <button
          type="button"
          className={`tool ${zoomIdx > 0 ? "is-active" : ""}`}
          onClick={() => setZoomIdx((z) => (z + 1) % PAPER_ZOOM.length)}
        >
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
        <p className="ws-phone-bar__note">
          {unlimited ? "Unlimited marking. Writing is free." : `${creditsLeft} left today. Writing is free.`}
        </p>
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
