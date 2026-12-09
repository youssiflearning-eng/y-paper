"use client";

import { useEffect, useRef, useState } from "react";
import { paperSlug, type Paper } from "@/lib/catalogue";

/**
 * The real paper, page by page, drawn straight from PMT's own PDF.
 *
 * The file is streamed through /api/paper-file, so the browser is on our own
 * address and no CORS or framing rule can get in the way. One document is kept
 * per paper, so turning a page does not download it again, and the canvas is
 * redrawn at device resolution whenever the window or the zoom changes.
 */

type PdfDoc = { numPages: number; getPage(n: number): Promise<PdfPage> };
type PdfPage = {
  getViewport(p: { scale: number }): { width: number; height: number };
  render(p: { canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> };
};

const documents = new Map<string, Promise<PdfDoc>>();

async function loadDocument(url: string): Promise<PdfDoc> {
  const cached = documents.get(url);
  if (cached) return cached;
  const job = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`paper file ${res.status}`);
    const data = new Uint8Array(await res.arrayBuffer());
    const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
    return pdfjs.getDocument({
      data,
      isEvalSupported: false,
      // fonts, colour profiles and the two wasm decoders live with us, so a
      // scanned or odd paper still draws the way Cambridge printed it
      cMapUrl: "/pdfjs/cmaps/",
      cMapPacked: true,
      standardFontDataUrl: "/pdfjs/standard_fonts/",
      wasmUrl: "/pdfjs/wasm/",
      iccUrl: "/pdfjs/iccs/",
    }).promise as Promise<PdfDoc>;
  })();
  documents.set(url, job);
  job.catch(() => documents.delete(url));
  return job;
}

export function PaperPage({
  paper,
  page,
  onPages,
  onCanvas,
  onFail,
  onRatio,
  ratioHint,
  label,
}: {
  paper: Paper;
  page: number;
  onPages?: (n: number) => void;
  onCanvas?: (canvas: HTMLCanvasElement | null) => void;
  onFail?: () => void;
  /** the page's own height/width, so a stack of pages reserves the right height */
  onRatio?: (ratio: number) => void;
  ratioHint?: number;
  label?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ratio, setRatio] = useState(ratioHint ?? 1.414);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const [width, setWidth] = useState(0);

  // follow the container's width, so a zoom or a rotation redraws crisply
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const read = () => setWidth(Math.round(host.clientWidth));
    read();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(read);
    ro.observe(host);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const slug = paperSlug(paper);
    const canvas = canvasRef.current;
    if (!canvas || width < 40) return;

    setState((s) => (s === "ready" ? s : "loading"));

    (async () => {
      try {
        const doc = await loadDocument(`/api/paper-file/${slug}?type=qp`);
        if (cancelled) return;
        onPages?.(doc.numPages);
        const target = Math.min(Math.max(1, page), doc.numPages);
        const pdfPage = await doc.getPage(target);
        if (cancelled) return;

        const base = pdfPage.getViewport({ scale: 1 });
        const shape = base.height / base.width;
        if (Math.abs(shape - ratio) > 0.01) setRatio(shape);
        onRatio?.(shape);

        const dpr = Math.min(2, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
        const scale = (width * dpr) / base.width;
        const viewport = pdfPage.getViewport({ scale });
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2d context");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
        if (cancelled) return;
        setState("ready");
        onCanvas?.(canvas);
      } catch {
        if (cancelled) return;
        setState("failed");
        onCanvas?.(null);
        onFail?.();
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper.id, page, width]);

  return (
    <div className="pdfpage" ref={hostRef} style={{ aspectRatio: `1 / ${ratio}` }}>
      <canvas ref={canvasRef} className="pdfpage__canvas" aria-label={label ?? "The paper, page by page"} />
      {state !== "ready" && (
        <div className="pdfpage__veil" aria-hidden>
          <span className="pdfpage__sheet" />
          <span className="pdfpage__sheet" />
          <span className="pdfpage__sheet" />
          <span className="pdfpage__sheet" />
          <span className="pdfpage__sheet" />
        </div>
      )}
    </div>
  );
}
