'use client';

import type { PDFDocumentProxy, PDFPageProxy, PageViewport } from 'pdfjs-dist';

export interface Stroke {
  id: string;
  /** Points in PDF space, origin top-left, y downwards. */
  points: [number, number][];
  color: string;
  width: number;
}

export interface InkOp {
  kind: 'stroke' | 'erase';
  id?: string;
  points?: [number, number][];
  color?: string;
  width?: number;
}

export const INK_COLOR = '#16233b';
export const INK_WIDTH = 1.7;

export function pageHeightOf(page: PDFPageProxy): number {
  const view = page.view;
  return view[3] - view[1];
}

/** Load a paper. The worker file is served from our own origin. */
export async function loadPdf(url: string): Promise<PDFDocumentProxy> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) {
    throw new Error('the paper could not be loaded');
  }
  const data = await response.arrayBuffer();
  return pdfjs.getDocument({ data, isEvalSupported: false }).promise;
}

/** Render one page into a canvas and hand back the viewport that made it. */
export async function renderPage(
  doc: PDFDocumentProxy,
  pageNo: number,
  scale: number,
  rotation: number,
  canvas: HTMLCanvasElement,
): Promise<{ page: PDFPageProxy; viewport: PageViewport }> {
  const page = await doc.getPage(pageNo);
  const viewport = page.getViewport({ scale, rotation });
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('the canvas is not available');
  context.clearRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport }).promise;
  return { page, viewport };
}

/** Project a point of the paper onto a rendered viewport. */
export function projectPoint(
  viewport: PageViewport,
  pageHeight: number,
  x: number,
  y: number,
): [number, number] {
  const point = viewport.convertToViewportPoint(x, pageHeight - y);
  return [point[0], point[1]];
}

export function drawStroke(
  context: CanvasRenderingContext2D,
  stroke: Stroke,
  viewport: PageViewport,
  pageHeight: number,
  scale: number,
): void {
  if (stroke.points.length === 0) return;
  context.save();
  context.lineWidth = stroke.width * scale;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.strokeStyle = stroke.color;
  context.beginPath();
  const [x0, y0] = projectPoint(viewport, pageHeight, stroke.points[0][0], stroke.points[0][1]);
  context.moveTo(x0, y0);
  for (let i = 1; i < stroke.points.length; i += 1) {
    const [x, y] = projectPoint(viewport, pageHeight, stroke.points[i][0], stroke.points[i][1]);
    context.lineTo(x, y);
  }
  if (stroke.points.length === 1) {
    context.lineTo(x0 + 0.1, y0 + 0.1);
  }
  context.stroke();
  context.restore();
}

export function drawStrokes(
  context: CanvasRenderingContext2D,
  strokes: Stroke[],
  viewport: PageViewport,
  pageHeight: number,
  scale: number,
): void {
  for (const stroke of strokes) {
    drawStroke(context, stroke, viewport, pageHeight, scale);
  }
}

/**
 * The composite the model reads: the page, upright, with the student's ink on
 * top. It is built on the spot and never stored — it is a picture of a
 * student's handwriting.
 */
export async function buildComposite(
  doc: PDFDocumentProxy,
  pageNo: number,
  strokes: Stroke[],
  targetWidth = 1400,
): Promise<{ dataUrl: string; width: number; height: number; pageWidth: number; pageHeight: number }> {
  const page = await doc.getPage(pageNo);
  const base = page.getViewport({ scale: 1, rotation: 0 });
  const scale = Math.min(3, Math.max(1.5, targetWidth / base.width));
  const viewport = page.getViewport({ scale, rotation: 0 });

  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('the canvas is not available');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: context, viewport }).promise;

  const height = pageHeightOf(page);
  drawStrokes(context, strokes, viewport, height, scale);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.86),
    width: canvas.width,
    height: canvas.height,
    pageWidth: base.width,
    pageHeight: height,
  };
}

/** The text of a PDF, used for the mark scheme. */
export async function extractPdfText(url: string, maxChars = 120_000): Promise<string> {
  const response = await fetch(url, { credentials: 'same-origin' });
  if (!response.ok) throw new Error('the mark scheme could not be read');
  return extractPdfTextFromBlob(await response.blob(), maxChars);
}

/** The text of a PDF the student has just chosen. */
export async function extractPdfTextFromBlob(
  blob: Blob,
  maxChars = 120_000,
): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const data = await blob.arrayBuffer();
  const doc = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
  const parts: string[] = [];
  let total = 0;
  for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) parts.push(text);
    total += text.length;
    if (total > maxChars) break;
  }
  return parts.join('\n').slice(0, maxChars);
}
