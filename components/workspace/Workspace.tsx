'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PDFDocumentProxy, PageViewport } from 'pdfjs-dist';
import { MarkOverlay } from '@/components/mark/Overlay';
import { QuotaChip } from '@/components/mark/QuotaChip';
import { AI_BUSY_MESSAGE, AI_UNREADABLE_MESSAGE } from '@/lib/brand';
import type { MarkingSpec } from '@/lib/marking/schema';
import type { QuotaState } from '@/lib/quota';
import {
  buildComposite,
  drawStrokes,
  INK_COLOR,
  INK_WIDTH,
  loadPdf,
  pageHeightOf,
  renderPage,
} from './pdf';
import type { InkOp, Stroke } from './pdf';

export interface WorkspaceProps {
  paperId: string;
  title: string;
  fileUrl: string;
  marks: Record<number, MarkingSpec>;
  ink: Record<number, InkOp[]>;
  inkVersion: Record<number, number>;
  quota: QuotaState | null;
}

interface PageSize {
  width: number;
  height: number;
}

export function Workspace({
  paperId,
  title,
  fileUrl,
  marks: initialMarks,
  ink: initialInk,
  inkVersion: initialVersion,
  quota: initialQuota,
}: WorkspaceProps) {
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<PageSize[]>([]);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [strokes, setStrokes] = useState<Record<number, Stroke[]>>(() => {
    const map: Record<number, Stroke[]> = {};
    for (const [page, ops] of Object.entries(initialInk)) {
      const list = (ops as InkOp[])
        .filter((op) => op.kind === 'stroke' && Array.isArray(op.points))
        .map((op, index) => ({
          id: op.id ?? `s${index}`,
          points: op.points as [number, number][],
          color: op.color ?? INK_COLOR,
          width: op.width ?? INK_WIDTH,
        }));
      if (list.length) map[Number(page)] = list;
    }
    return map;
  });
  const [marks, setMarks] = useState<Record<number, MarkingSpec>>(initialMarks);
  const [quota, setQuota] = useState<QuotaState | null>(initialQuota);
  const [busyPage, setBusyPage] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [exportReady, setExportReady] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const paperRef = useRef<HTMLDivElement | null>(null);
  const versionRef = useRef<Record<number, number>>(initialVersion);
  const pendingRef = useRef<Record<number, InkOp[]>>({});
  const flushTimer = useRef<Record<number, number>>({});

  // ---- the paper -----------------------------------------------------------
  useEffect(() => {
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
        if (!cancelled) setSizes(collected);

        // the ink op log for every page
        const results = await Promise.all(
          collected.map((_, index) =>
            fetch(`/api/papers/${paperId}/pages/${index + 1}/ink`, { cache: 'no-store' })
              .then((response) => (response.ok ? response.json() : null))
              .catch(() => null),
          ),
        );
        if (cancelled) return;
        const inkMap: Record<number, Stroke[]> = {};
        const versionMap: Record<number, number> = { ...versionRef.current };
        results.forEach((payload, index) => {
          if (!payload) return;
          const pageNo = index + 1;
          versionMap[pageNo] = Number(payload.version ?? 0);
          const list: Stroke[] = [];
          for (const row of payload.rows ?? []) {
            for (const op of row.ops ?? []) {
              if (op.kind !== 'stroke' || !Array.isArray(op.points)) continue;
              list.push({
                id: op.id ?? `s${pageNo}-${list.length}`,
                points: op.points,
                color: op.color ?? INK_COLOR,
                width: op.width ?? INK_WIDTH,
              });
            }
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
  }, [fileUrl, paperId]);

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
      const response = await fetch('/api/quota', { cache: 'no-store' });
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
      const baseVersion = versionRef.current[pageNo] ?? 0;
      try {
        const response = await fetch(`/api/papers/${paperId}/pages/${pageNo}/ink`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ baseVersion, ops }),
        });
        if (response.status === 409) {
          const payload = await response.json().catch(() => null);
          if (payload?.current_ink_version !== undefined) {
            versionRef.current[pageNo] = payload.current_ink_version;
          }
          setNotice({
            kind: 'error',
            text: 'This page changed somewhere else. Reload the page to see the latest writing.',
          });
          return;
        }
        if (!response.ok) return;
        const payload = (await response.json()) as { version: number };
        versionRef.current[pageNo] = payload.version;
      } catch {
        pendingRef.current[pageNo] = ops;
      }
    },
    [paperId],
  );

  const scheduleFlush = useCallback(
    (pageNo: number) => {
      if (flushTimer.current[pageNo]) window.clearTimeout(flushTimer.current[pageNo]);
      flushTimer.current[pageNo] = window.setTimeout(() => {
        void flushInk(pageNo);
      }, 700);
    },
    [flushInk],
  );

  const onStroke = useCallback(
    (pageNo: number, stroke: Stroke) => {
      setStrokes((current) => ({
        ...current,
        [pageNo]: [...(current[pageNo] ?? []), stroke],
      }));
      const ops = pendingRef.current[pageNo] ?? [];
      ops.push({
        kind: 'stroke',
        id: stroke.id,
        points: stroke.points,
        color: stroke.color,
        width: stroke.width,
      });
      pendingRef.current[pageNo] = ops;
      scheduleFlush(pageNo);
    },
    [scheduleFlush],
  );

  const onUndo = useCallback(
    (pageNo: number) => {
      setStrokes((current) => {
        const list = current[pageNo] ?? [];
        if (list.length === 0) return current;
        const removed = list[list.length - 1];
        const next = { ...current, [pageNo]: list.slice(0, -1) };
        const ops = pendingRef.current[pageNo] ?? [];
        ops.push({ kind: 'erase', id: removed.id });
        pendingRef.current[pageNo] = ops;
        scheduleFlush(pageNo);
        return next;
      });
    },
    [scheduleFlush],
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
      try {
        await flushInk(pageNo);
        const version = versionRef.current[pageNo] ?? 0;
        const composite = await buildComposite(doc, pageNo, pageStrokes);
        const response = await fetch(`/api/papers/${paperId}/pages/${pageNo}/mark`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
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
          setNotice({
            kind: 'info',
            text: 'You have marked every page you can today. The next one frees up on its own.',
          });
          return;
        }
        if (response.status === 409) {
          setNotice({
            kind: 'error',
            text: 'This page changed somewhere else. Reload the page to see the latest writing.',
          });
          return;
        }
        if (response.status === 422) {
          setNotice({ kind: 'info', text: `${AI_UNREADABLE_MESSAGE} That one did not use a page.` });
          return;
        }
        if (!response.ok || !payload?.run) {
          setNotice({ kind: 'error', text: `${AI_BUSY_MESSAGE} That one did not use a page.` });
          return;
        }

        setMarks((current) => ({ ...current, [pageNo]: payload.run.spec }));
        setQuota(payload.quota);
        const total = payload.run.total;
        setNotice({
          kind: 'ok',
          text: `Marked: ${total.awarded} of ${total.max} on this page.`,
        });

        // the annotated PDF is produced in the background
        for (let attempt = 0; attempt < 12; attempt += 1) {
          await new Promise((resolve) => setTimeout(resolve, 2500));
          const check = await fetch(
            `/api/paper-file?paper=${paperId}&kind=export&check=1`,
            { cache: 'no-store' },
          ).catch(() => null);
          if (check?.ok) {
            const info = await check.json().catch(() => null);
            if (info?.ready) {
              setExportReady(true);
              break;
            }
          }
        }
      } catch {
        setNotice({ kind: 'error', text: 'Something went wrong while marking this page.' });
      } finally {
        setBusyPage(null);
      }
    },
    [busyPage, doc, flushInk, paperId, strokes],
  );

  const pageNumbers = useMemo(
    () => sizes.map((_, index) => index + 1),
    [sizes],
  );

  return (
    <div className="ws">
      <div className="ws__toolbar">
        <span className="bar__code">{title}</span>
        <span className="ws__toolbar-spacer" />
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
          aria-label="Zoom out"
        >
          −
        </button>
        <span className="bar__code">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.15).toFixed(2))))}
          aria-label="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setRotation((r) => (r + 90) % 360)}
          aria-label="Rotate the page"
        >
          Rotate
        </button>
        <QuotaChip quota={quota} />
        {exportReady ? (
          <a
            className="btn"
            href={`/api/paper-file?paper=${paperId}&kind=export`}
            download
          >
            Download marked PDF
          </a>
        ) : null}
      </div>

      {notice ? (
        <div style={{ padding: '10px 12px 0' }}>
          <p
            className={`notice${notice.kind === 'error' ? ' notice--err' : notice.kind === 'ok' ? ' notice--ok' : ''}`}
            role="status"
          >
            {notice.text}
          </p>
        </div>
      ) : null}

      <div className="ws__paper" ref={paperRef}>
        {docError ? <p className="notice notice--err">This paper could not be opened: {docError}</p> : null}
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
                mark={marks[pageNo]}
                busy={busyPage === pageNo}
                disabled={busyPage !== null && busyPage !== pageNo}
                onStroke={(stroke) => onStroke(pageNo, stroke)}
                onUndo={() => onUndo(pageNo)}
                onMark={() => mark(pageNo)}
                onFocus={() => setCurrentPage(pageNo)}
                focused={currentPage === pageNo}
              />
            ))
          : null}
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
  mark?: MarkingSpec;
  busy: boolean;
  disabled: boolean;
  onStroke: (stroke: Stroke) => void;
  onUndo: () => void;
  onMark: () => void;
  onFocus: () => void;
  focused: boolean;
}

function PageView({
  doc,
  pageNo,
  size,
  zoom,
  rotation,
  strokes,
  mark,
  busy,
  disabled,
  onStroke,
  onUndo,
  onMark,
  onFocus,
  focused,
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
    const canvas = inkRef.current as HTMLCanvasElement;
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
      color: INK_COLOR,
      width: INK_WIDTH,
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
        style={{ width: cssWidth, height: cssHeight, zIndex: 2 }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        onPointerLeave={endStroke}
      />
      {mark ? (
        <div style={{ position: 'absolute', inset: 0, zIndex: 3, pointerEvents: 'none' }}>
          <MarkOverlay spec={mark} scale={zoom} />
        </div>
      ) : null}
      <span className="ws__label">Page {pageNo}</span>
      <div
        style={{
          position: 'absolute',
          top: 8,
          right: 8,
          zIndex: 4,
          display: 'flex',
          gap: 6,
        }}
      >
        <button
          type="button"
          className="btn btn--ghost"
          style={{ background: 'var(--surface)', border: '1px solid var(--line-2)' }}
          onClick={onUndo}
          disabled={strokes.length === 0 || disabled}
        >
          Undo
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={onMark}
          disabled={disabled}
        >
          {busy ? 'Marking…' : 'Mark this page'}
        </button>
      </div>
      {focused ? <span className="visually-hidden">Current page {pageNo}</span> : null}
    </div>
  );
}
