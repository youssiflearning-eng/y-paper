'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist';
import {
  DownloadIcon,
  EraserIcon,
  MinusIcon,
  PenIcon,
  PlusIcon,
  RotateIcon,
  UndoIcon,
  CheckIcon,
} from '@/components/ui/Icons';
import { QuotaChip } from '@/components/mark/QuotaChip';
import { CorrectionPanel, type PanelState } from '@/components/mark/CorrectionPanel';
import { BringPaper } from '@/components/workspace/BringPaper';
import { AddMarkScheme } from '@/components/workspace/AddMarkScheme';
import { AI_BUSY_MESSAGE, AI_UNREADABLE_MESSAGE, AI_UNAVAILABLE_MESSAGE } from '@/lib/brand';
import type { MarkingSpec } from '@/lib/marking/schema';
import type { QuotaState } from '@/lib/quota';
import { authHeaders, refreshSession } from '@/lib/firebase/client';
import {
  appendInk,
  clearInk,
  downloadExport,
  downloadSource,
  loadInk,
  loadMarks,
  loadPaper,
  savePaper,
  uploadPaperFile,
  type PaperMeta,
} from '@/lib/firebase/store';
import {
  buildComposite,
  drawStrokes,
  ERASER_COLOR,
  ERASER_WIDTH,
  INK_COLOR,
  INK_WIDTH,
  loadPdf,
  pageHeightOf,
  renderPage,
} from './pdf';
import type { InkOp, Stroke } from './pdf';
import { buildDraftPdf, draftPaperFor } from '@/lib/pdf/draft';
import { componentOf, sessionName, subjectOf } from '@/lib/catalogue';

export interface WorkspaceProps {
  uid: string;
  paperId: string;
  title: string;
  code: string;
  year: number;
  session: string;
  component: string;
}

interface PageSize {
  width: number;
  height: number;
}

export function Workspace({
  uid,
  paperId,
  title,
  code,
  year,
  session,
  component,
}: WorkspaceProps) {
  const [paper, setPaper] = useState<PaperMeta | null | undefined>(undefined);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [strokes, setStrokes] = useState<Record<number, Stroke[]>>({});
  const [marks, setMarks] = useState<Record<number, MarkingSpec>>({});
  const [quota, setQuota] = useState<QuotaState | null>(null);
  const [busyPage, setBusyPage] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [panelState, setPanelState] = useState<PanelState>('idle');
  const [panelPage, setPanelPage] = useState<number | null>(null);
  const [exportReady, setExportReady] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');

  const paperRef = useRef<HTMLDivElement | null>(null);
  const versionRef = useRef<Record<number, number>>({});
  const pendingRef = useRef<Record<number, InkOp[]>>({});
  const flushTimer = useRef<Record<number, number>>({});

  /**
   * The paper the catalogue lays out, as bytes.
   *
   * Pure: the same route gives the same paper, every time, on any machine.
   * That is what lets a paper be rebuilt if its stored copy ever goes missing
   * — and what makes the fallback below honest rather than a different paper
   * wearing the same title.
   */
  // a tab that has been sitting open comes back with a stale cookie; renew it
  // before anything on the page asks Storage for a file
  useEffect(() => {
    const renew = () => {
      if (document.visibilityState === 'visible') void refreshSession();
    };
    document.addEventListener('visibilitychange', renew);
    renew();
    return () => document.removeEventListener('visibilitychange', renew);
  }, []);

  const generate = useCallback(async () => {
    const subject = subjectOf(code);
    const definition = componentOf(code, component);
    return buildDraftPdf(
      draftPaperFor({
        level: subject?.level ?? 'Cambridge',
        subject: subject?.name ?? 'Physics',
        code,
        year,
        session: sessionName(session),
        componentTitle: definition?.title ?? component,
        marks: definition?.marks ?? 60,
        minutes: definition?.minutes ?? 75,
      }),
    );
  }, [code, component, year, session]);

  // ---- the paper -----------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    void (async () => {
      let meta = await loadPaper(uid, paperId);
      if (cancelled) return;

      /*
       * A paper that has never been opened opens on the paper the catalogue
       * generates.
       *
       * This is the fix for "when I press any paper it doesn't open": an empty
       * paper used to show an upload form, so pressing a paper led to a form
       * rather than to a paper. Now the press produces a real, six-page
       * practice paper — a cover with the marks and the time from the
       * catalogue, four sections of ruled answer space with a mark box per
       * question, and a page for working — and the reader below opens it. The
       * student writes on it straight away; he can replace it with his own file
       * at any time, and the form is still there for that.
       */
      /*
       * A paper that has never been opened opens on the paper the catalogue
       * generates.
       *
       * The important word is "opens". This used to build the PDF, upload it
       * to Cloud Storage, and then download it again before showing anything.
       * Both of those steps go through the Storage rules, so a session cookie
       * that had quietly expired turned "press a paper" into "The paper file
       * could not be opened" — for a file the browser had just made itself.
       *
       * So the generated paper is built, opened from a local object URL, and
       * only then put away in Storage. The student is reading a third of a
       * second after pressing the paper, and the upload is bookkeeping. If the
       * upload fails, the paper is still on screen and the ink still saves.
       */
      if (!meta) {
        try {
          const blob = await generate();
          if (cancelled) return;

          objectUrl = URL.createObjectURL(blob);
          setFileUrl(objectUrl);
          meta = {
            code,
            year,
            session,
            component,
            title,
            sourcePath: null,
            markSchemeText: null,
            markSchemeVersion: 0,
            pageCount: null,
          };
          setPaper(meta);

          // durability, in the background: the paper is already on screen
          void uploadPaperFile(uid, paperId, blob, 'source')
            .then(async (sourcePath) => {
              if (cancelled) return;
              const stored = { ...meta, sourcePath } as PaperMeta;
              await savePaper(uid, paperId, stored);
              if (!cancelled) setPaper(stored);
            })
            .catch((cause: unknown) => {
              // the paper works without it; only the copy is missing
              console.warn('[paper] the paper could not be filed:', cause);
            });
        } catch (cause) {
          // the paper could not be laid out at all: the form, rather than a lie
          console.error('[paper] the paper could not be generated:', cause);
          if (!cancelled) setPaper(null);
          return;
        }
      } else {
        setPaper(meta);
      }

      if (!meta.sourcePath) {
        // freshly generated: the bytes above are already open
        const marked = await loadMarks(uid, paperId).catch(() => ({}));
        if (!cancelled) setMarks(marked);
        return;
      }

      await refreshSession();
      const blob = await downloadSource(uid, paperId);
      if (cancelled) return;
      if (!blob) {
        /*
         * The stored copy would not come. This is where "it doesn't open"
         * used to end, for good. The paper is deterministic, so it is simply
         * laid out again here and opened from memory: the student reads the
         * paper they pressed, and the missing file is replaced on the way past.
         */
        console.warn('[paper] the stored copy is missing; laying the paper out again');
        try {
          const rebuilt = await generate();
          if (cancelled) return;
          objectUrl = URL.createObjectURL(rebuilt);
          setFileUrl(objectUrl);
          void uploadPaperFile(uid, paperId, rebuilt, 'source').catch(() => undefined);
          const marked = await loadMarks(uid, paperId).catch(() => ({}));
          if (!cancelled) setMarks(marked);
          return;
        } catch {
          if (!cancelled) setDocError('The paper file could not be opened.');
          return;
        }
      }
      objectUrl = URL.createObjectURL(blob);
      setFileUrl(objectUrl);

      const marked = await loadMarks(uid, paperId);
      if (cancelled) return;
      setMarks(marked);
    })();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [uid, paperId, reloadKey, generate]);

  // ---- the document --------------------------------------------------------
  useEffect(() => {
    if (!fileUrl) return;
    let cancelled = false;

    loadPdf(fileUrl)
      .then(async (loaded) => {
        if (cancelled) return;
        setDoc(loaded);
        const collected: PageSize[] = [];
        for (let pageNo = 1; pageNo <= loaded.numPages; pageNo += 1) {
          const page = await loaded.getPage(pageNo);
          const viewport = page.getViewport({ scale: 1, rotation: 0 });
          collected.push({ width: viewport.width, height: viewport.height });
        }
        if (cancelled) return;
        setSizes(collected);

        if (paper && paper.pageCount !== collected.length) {
          await savePaper(uid, paperId, { ...paper, pageCount: collected.length });
        }

        // the ink op log for every page
        const results = await Promise.all(
          collected.map((_, index) => loadInk(uid, paperId, index + 1).catch(() => null)),
        );
        if (cancelled) return;
        const inkMap: Record<number, Stroke[]> = {};
        const versionMap: Record<number, number> = { ...versionRef.current };
        results.forEach((payload, index) => {
          if (!payload) return;
          const pageNo = index + 1;
          versionMap[pageNo] = payload.version;
          const list: Stroke[] = [];
          for (const op of payload.ops) {
            if ((op.kind !== 'stroke' && op.kind !== 'erase') || !Array.isArray(op.points)) continue;
            list.push({
              id: op.id ?? `s${pageNo}-${list.length}`,
              points: op.points as [number, number][],
              // an eraser is stored as a stroke whose colour is the sentinel
              color: op.color ?? (op.kind === 'erase' ? ERASER_COLOR : INK_COLOR),
              width: op.width ?? INK_WIDTH,
            });
          }
          if (list.length) inkMap[pageNo] = list;
        });
        versionRef.current = versionMap;
        setStrokes((current) => ({ ...inkMap, ...current }));
      })
      .catch((error: Error) => {
        if (!cancelled) setDocError(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, [fileUrl, uid, paperId, paper]);

  // fit the page to the width of the reader
  useEffect(() => {
    const el = paperRef.current;
    if (!el || sizes.length === 0) return;
    const fit = () => {
      const available = el.clientWidth - 28;
      const width = sizes[0]?.width ?? 595;
      setZoom(Math.min(2, Math.max(0.5, available / width)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [sizes]);

  // ---- the quota -----------------------------------------------------------
  const refreshQuota = useCallback(async () => {
    try {
      const response = await fetch('/api/quota', {
        cache: 'no-store',
        headers: await authHeaders(),
      });
      if (!response.ok) return;
      const next = (await response.json()) as QuotaState;
      setQuota(next);
    } catch {
      // offline: the chip shows nothing rather than a guess
    }
  }, []);

  useEffect(() => {
    refreshQuota();
    const onFocus = () => refreshQuota();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshQuota]);

  useEffect(() => {
    if (!quota?.resets_at) return;
    const delay = Math.max(1000, new Date(quota.resets_at).getTime() - Date.now() + 1000);
    const timer = window.setTimeout(refreshQuota, delay);
    return () => window.clearTimeout(timer);
  }, [quota?.resets_at, refreshQuota]);

  // ---- the ink -------------------------------------------------------------
  const flushInk = useCallback(
    async (pageNo: number) => {
      const ops = pendingRef.current[pageNo];
      if (!ops || ops.length === 0) return;
      pendingRef.current[pageNo] = [];
      try {
        const version = await appendInk(uid, paperId, pageNo, ops);
        versionRef.current[pageNo] = version;
      } catch {
        pendingRef.current[pageNo] = ops;
      }
    },
    [uid, paperId],
  );

  const scheduleFlush = useCallback(
    (pageNo: number) => {
      if (flushTimer.current[pageNo]) window.clearTimeout(flushTimer.current[pageNo]);
      flushTimer.current[pageNo] = window.setTimeout(() => {
        void flushInk(pageNo);
      }, 900);
    },
    [flushInk],
  );

  const onStroke = useCallback(
    (pageNo: number, stroke: Stroke) => {
      setStrokes((current) => ({
        ...current,
        [pageNo]: [...(current[pageNo] ?? []), stroke],
      }));
      pendingRef.current[pageNo] = [
        ...(pendingRef.current[pageNo] ?? []),
        {
          // the eraser travels as an 'erase' op, so the server sees what it is
          kind: stroke.color === ERASER_COLOR ? 'erase' : 'stroke',
          id: stroke.id,
          points: stroke.points,
          color: stroke.color,
          width: stroke.width,
        },
      ];
      scheduleFlush(pageNo);
    },
    [scheduleFlush],
  );

  const onUndo = useCallback(
    (pageNo: number) => {
      setStrokes((current) => {
        const list = current[pageNo] ?? [];
        if (list.length === 0) return current;
        return { ...current, [pageNo]: list.slice(0, -1) };
      });
      // an undo is a new operation, not an edit of history: the ink is append only
      const removed = strokes[pageNo]?.[strokes[pageNo].length - 1];
      if (!removed) return;
      pendingRef.current[pageNo] = [
        ...(pendingRef.current[pageNo] ?? []),
        {
          kind: 'erase',
          id: `e${removed.id}`,
          points: removed.points,
        },
      ];
      scheduleFlush(pageNo);
    },
    [strokes, scheduleFlush],
  );

  // ---- marking -------------------------------------------------------------
  const mark = useCallback(
    async (pageNo: number) => {
      if (busyPage !== null || !doc) return;
      const pageStrokes = strokes[pageNo] ?? [];
      if (pageStrokes.length === 0) {
        setNotice({
          kind: 'info',
          text: 'Write your answer on the page first — a page with nothing on it cannot be marked.',
        });
        return;
      }
      setBusyPage(pageNo);
      setNotice(null);
      setPanelState('marking');
      setPanelPage(pageNo);
      try {
        await flushInk(pageNo);
        const version = versionRef.current[pageNo] ?? 0;
        const composite = await buildComposite(doc, pageNo, pageStrokes);
        const response = await fetch(`/api/papers/${paperId}/pages/${pageNo}/mark`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', ...(await authHeaders()) },
          body: JSON.stringify({
            inkVersion: version,
            composite: composite.dataUrl,
            pageWidth: composite.pageWidth,
            pageHeight: composite.pageHeight,
          }),
        });
        const payload = await response.json().catch(() => null);

        if (response.status === 429) {
          if (payload?.quota) setQuota(payload.quota);
          setPanelState('idle');
          setNotice({
            kind: 'info',
            text: 'You have marked every page you can today. The next one frees up on its own.',
          });
          return;
        }
        if (response.status === 409) {
          setPanelState('idle');
          setNotice({
            kind: 'error',
            text: 'This page changed somewhere else. Reload the page to see the latest writing.',
          });
          return;
        }
        if (response.status === 422) {
          setPanelState('idle');
          if (payload?.error === 'mark_scheme_missing') {
            setNotice({
              kind: 'error',
              text: 'This paper has no mark scheme yet, so it cannot be marked. Add the mark scheme and try again.',
            });
            return;
          }
          setNotice({ kind: 'info', text: `${AI_UNREADABLE_MESSAGE} That one did not use a page.` });
          return;
        }
        if (response.status === 503) {
          setPanelState('idle');
          setNotice({ kind: 'error', text: AI_UNAVAILABLE_MESSAGE });
          return;
        }
        if (!response.ok || !payload?.run) {
          setPanelState('idle');
          setNotice({ kind: 'error', text: `${AI_BUSY_MESSAGE} That one did not use a page.` });
          return;
        }

        setMarks((current) => ({ ...current, [pageNo]: payload.run.spec }));
        setQuota(payload.quota);
        setPanelState('done');
        const total = payload.run.total;
        setNotice({
          kind: 'ok',
          text: `Marked: ${total.awarded} of ${total.max} on this page.`,
        });

        // the annotated PDF is produced in the background
        for (let attempt = 0; attempt < 14; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 2500));
          const blob = await downloadExport(uid, paperId);
          if (blob) {
            setExportReady(true);
            break;
          }
        }
      } catch {
        setPanelState('idle');
        setNotice({ kind: 'error', text: 'Something went wrong while marking this page.' });
      } finally {
        setBusyPage(null);
      }
    },
    [busyPage, doc, flushInk, paperId, strokes, uid],
  );

  const downloadThePdf = useCallback(async () => {
    const blob = await downloadExport(uid, paperId);
    if (!blob) {
      setNotice({ kind: 'info', text: 'The marked PDF is not ready yet. Give it a moment.' });
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${code}-${year}-${session}-${component}-marked.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, [uid, paperId, code, year, session, component]);

  const pageNumbers = useMemo(() => sizes.map((_, index) => index + 1), [sizes]);

  if (paper === undefined) {
    return (
      <main className="page">
        <p className="notice">Opening the paper…</p>
      </main>
    );
  }

  if (!paper) {
    return (
      <main className="page">
        <div className="page__head">
          <h1 className="page__title">{title}</h1>
          <p className="page__sub">
            Bring the question paper, and this page becomes yours to write on. The mark scheme can
            come later, but the paper is marked once it is there.
          </p>
        </div>
        <BringPaper
          uid={uid}
          paperId={paperId}
          code={code}
          year={year}
          session={session}
          component={component}
          title={title}
          onDone={() => {
            // the files are in place; the reader below opens them
            setSizes([]);
            setDoc(null);
            setFileUrl(null);
            setReloadKey((k) => k + 1);
          }}
        />
      </main>
    );
  }

  return (
    <div className="ws">
      <div className="ws__toolbar">
        <span className="ws__title">
          <b>{title}</b>
          <span>
            Page {currentPage}
            {sizes.length ? ` of ${sizes.length}` : ''}
            {paper.pageCount ? ` · ${paper.pageCount} in the file` : ''}
          </span>
        </span>

        {/* the pen, the eraser and the undo are one object: you are always
            holding exactly one of them */}
        <div className="tools" role="group" aria-label="The pen">
          <button
            type="button"
            className="tool"
            aria-pressed={tool === 'pen'}
            onClick={() => setTool('pen')}
            title="Pen — black ink"
          >
            <PenIcon size={15} />
            <span>Pen</span>
          </button>
          <button
            type="button"
            className="tool"
            aria-pressed={tool === 'eraser'}
            onClick={() => setTool('eraser')}
            title="Eraser — rub a stroke out"
          >
            <EraserIcon size={15} />
            <span>Eraser</span>
          </button>
          <button
            type="button"
            className="tool"
            onClick={() => onUndo(currentPage)}
            disabled={(strokes[currentPage] ?? []).length === 0}
            title="Undo the last stroke on this page"
          >
            <UndoIcon size={15} />
            <span>Undo</span>
          </button>
        </div>

        <div className="tools" role="group" aria-label="The page">
          <button
            type="button"
            className="tool tool--icon"
            onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
            aria-label="Zoom out"
            title="Zoom out"
          >
            <MinusIcon size={15} />
          </button>
          <span
            className="bar__code"
            style={{ minWidth: 40, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="tool tool--icon"
            onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
            aria-label="Zoom in"
            title="Zoom in"
          >
            <PlusIcon size={15} />
          </button>
          <button
            type="button"
            className="tool tool--icon"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Rotate the page"
            title="Rotate"
          >
            <RotateIcon size={15} />
          </button>
        </div>

        <button
          type="button"
          className={`tool${replacing ? '' : ''}`}
          style={{
            height: 38,
            border: '1px solid var(--line-2)',
            borderRadius: 999,
            padding: '0 14px',
            background: 'var(--surface)',
          }}
          onClick={() => setReplacing((v) => !v)}
          aria-expanded={replacing}
        >
          {replacing ? 'Cancel' : 'Change the file'}
        </button>

        <QuotaChip quota={quota} />
      </div>

      {replacing && paper ? (
        <div className="ws__replace">
          <p className="ws__replace-lead">
            {Object.values(strokes).some((list) => list.length > 0) || Object.keys(marks).length > 0
              ? 'The writing on this file goes with it: the new file starts clean, and every page is marked again.'
              : 'A different file for this paper. The one you have is put aside.'}
          </p>
          <BringPaper
            uid={uid}
            paperId={paperId}
            code={code}
            year={year}
            session={session}
            component={component}
            title={title}
            existing={paper}
            onCancel={() => setReplacing(false)}
            onDone={async (next) => {
              // The old strokes were drawn on the old pages. They are cleared
              // first: a page half written on, over a different paper, is worse
              // than a page with nothing on it.
              await clearInk(uid, paperId).catch((cause) => {
                console.error('[paper] the old ink could not be cleared:', cause);
              });
              setStrokes({});
              setMarks({});
              setSizes([]);
              setDoc(null);
              setFileUrl(null);
              setDocError(null);
              setExportReady(false);
              setPanelState('idle');
              setPanelPage(null);
              setCurrentPage(1);
              setPaper(next);
              setReplacing(false);
              setReloadKey((k) => k + 1);
              setNotice({ kind: 'ok', text: 'The new file is open. Write on it as usual.' });
            }}
          />
        </div>
      ) : null}

      {paper && !paper.markSchemeText ? (
        <AddMarkScheme
          uid={uid}
          paperId={paperId}
          paper={paper}
          onSaved={(next) => {
            setPaper(next);
            setNotice({
              kind: 'ok',
              text: 'The mark scheme is here, so this paper can be marked now.',
            });
          }}
        />
      ) : null}

      {notice ? (
        <div className="ws__notice">
          <p
            className={`notice${notice.kind === 'error' ? ' notice--err' : notice.kind === 'ok' ? ' notice--ok' : ''}`}
            role="status"
          >
            {notice.text}
          </p>
        </div>
      ) : null}

      <div className="ws__body">
        <div className="ws__paper" ref={paperRef}>
          {docError ? (
            <p className="notice notice--err">This paper could not be opened: {docError}</p>
          ) : null}
          {!doc && !docError ? <p className="notice">Opening the paper…</p> : null}
          {doc
            ? pageNumbers.map((pageNo) => (
                <PageView
                  key={pageNo}
                  doc={doc}
                  pageNo={pageNo}
                  size={sizes[pageNo - 1]}
                  zoom={zoom}
                  rotation={rotation}
                  strokes={strokes[pageNo] ?? []}
                  busy={busyPage === pageNo}
                  disabled={busyPage !== null && busyPage !== pageNo}
                  onStroke={(stroke) => onStroke(pageNo, stroke)}
                  onUndo={() => onUndo(pageNo)}
                  onMark={() => mark(pageNo)}
                  onFocus={() => setCurrentPage(pageNo)}
                  focused={currentPage === pageNo}
                  tool={tool}
                />
              ))
            : null}
        </div>

        <CorrectionPanel
          state={panelState}
          pageNo={panelPage}
          spec={panelPage ? (marks[panelPage] ?? null) : null}
          exportReady={exportReady}
          onDownload={downloadThePdf}
        />
      </div>
    </div>
  );
}

interface PageViewProps {
  doc: PDFDocumentProxy;
  pageNo: number;
  size: PageSize;
  zoom: number;
  rotation: number;
  strokes: Stroke[];
  busy: boolean;
  disabled: boolean;
  onStroke: (stroke: Stroke) => void;
  onUndo: () => void;
  onMark: () => void;
  onFocus: () => void;
  focused: boolean;
  tool: 'pen' | 'eraser';
}

function PageView({
  doc,
  pageNo,
  size,
  zoom,
  rotation,
  strokes,
  busy,
  disabled,
  onStroke,
  onUndo,
  onMark,
  onFocus,
  focused,
  tool,
}: PageViewProps) {
  const holderRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<PageViewport | null>(null);
  const pageHeightRef = useRef(0);
  const committedRef = useRef<Stroke[]>(strokes);
  const liveRef = useRef<Stroke | null>(null);
  const penSeen = useRef(false);
  const [visible, setVisible] = useState(pageNo <= 2);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    committedRef.current = strokes;
  }, [strokes]);

  useEffect(() => {
    const el = holderRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setVisible(true);
        }
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !doc || !canvasRef.current || !inkRef.current) return;
    let cancelled = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    void (async () => {
      const { page, viewport } = await renderPage(
        doc,
        pageNo,
        zoom * dpr,
        rotation,
        canvasRef.current as HTMLCanvasElement,
      );
      if (cancelled) return;
      viewportRef.current = viewport;
      pageHeightRef.current = pageHeightOf(page);
      const cssWidth = `${viewport.width / dpr}px`;
      const cssHeight = `${viewport.height / dpr}px`;
      if (canvasRef.current) {
        canvasRef.current.style.width = cssWidth;
        canvasRef.current.style.height = cssHeight;
      }
      if (inkRef.current) {
        inkRef.current.style.width = cssWidth;
        inkRef.current.style.height = cssHeight;
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, pageNo, rotation, visible, zoom]);

  const repaint = useCallback(() => {
    const canvas = inkRef.current;
    const viewport = viewportRef.current;
    if (!canvas || !viewport) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const context = canvas.getContext('2d');
    if (!context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(context, committedRef.current, viewport, pageHeightRef.current, zoom * dpr);
    if (liveRef.current) {
      drawStrokes(context, [liveRef.current], viewport, pageHeightRef.current, zoom * dpr);
    }
  }, [zoom]);

  useEffect(() => {
    if (ready) repaint();
  }, [ready, repaint, strokes]);

  const toPoint = useCallback((event: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = event.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const x = (event.clientX - rect.left) * dpr;
    const y = (event.clientY - rect.top) * dpr;
    const viewport = viewportRef.current;
    if (!viewport) return [0, 0];
    const [pdfX, pdfY] = viewport.convertToPdfPoint(x, y);
    return [pdfX, pageHeightRef.current - pdfY];
  }, []);

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const element = event.currentTarget;
    if (event.pointerType === 'pen') penSeen.current = true;
    // palm rejection: once a pen has been used, a touch is a palm
    if (event.pointerType === 'touch' && penSeen.current) return;
    if (event.pointerType === 'touch' && (event.width > 40 || event.height > 40)) return;
    if (event.pointerType === 'mouse' && event.buttons !== 1) return;
    element.setPointerCapture(event.pointerId);
    liveRef.current = {
      id: `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
      points: [toPoint(event)],
      // the eraser is a stroke too; its colour is the sentinel that tells the
      // renderer to cut rather than paint
      color: tool === 'eraser' ? ERASER_COLOR : INK_COLOR,
      width: tool === 'eraser' ? ERASER_WIDTH : INK_WIDTH,
    };
    repaint();
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!liveRef.current) return;
    const point = toPoint(event);
    const last = liveRef.current.points[liveRef.current.points.length - 1];
    if (Math.abs(last[0] - point[0]) < 0.6 && Math.abs(last[1] - point[1]) < 0.6) return;
    liveRef.current.points.push(point);
    repaint();
  };

  const endStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!liveRef.current) return;
    const stroke = liveRef.current;
    liveRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // the pointer was already released
    }
    onStroke(stroke);
  };

  const sideways = rotation % 180 !== 0;
  const baseWidth = size ? size.width : 595;
  const baseHeight = size ? size.height : 842;
  const cssWidth = (sideways ? baseHeight : baseWidth) * zoom;
  const cssHeight = (sideways ? baseWidth : baseHeight) * zoom;

  return (
    <div
      className="ws__page"
      ref={holderRef}
      style={{ width: cssWidth, height: cssHeight }}
      onPointerDownCapture={onFocus}
    >
      <canvas ref={canvasRef} style={{ width: cssWidth, height: cssHeight }} />
      <canvas
        ref={inkRef}
        className="ws__ink"
        data-tool={tool}
        style={{ width: cssWidth, height: cssHeight, zIndex: 2 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onPointerLeave={endStroke}
      />
      <span className="ws__label">Page {pageNo}</span>
      <div className="ws__tools">
        <button
          type="button"
          className="tool tool--icon"
          onClick={onUndo}
          disabled={strokes.filter((s) => s.color !== ERASER_COLOR).length === 0 || disabled}
          aria-label={`Undo the last stroke on page ${pageNo}`}
          title="Undo"
        >
          <UndoIcon size={15} />
        </button>
        <button type="button" className="btn btn--primary btn--sm" onClick={onMark} disabled={disabled}>
          {busy ? 'Marking…' : 'Mark this page'}
        </button>
      </div>
      {focused ? <span className="visually-hidden">Current page {pageNo}</span> : null}
    </div>
  );
}
