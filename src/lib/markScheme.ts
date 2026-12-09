/**
 * The official mark scheme, read as text, so marking can be done against the
 * scheme Cambridge actually printed for this paper instead of a generic one.
 *
 * The PDF is streamed through our own proxy; only its text is taken, nothing is
 * stored. If the scheme is a scan with no text layer, or the paper has no mark
 * scheme linked, this returns an empty string and marking falls back to
 * examiner judgement — honestly, without pretending a scheme was read.
 */

const cache = new Map<string, Promise<string>>();

const LIMIT = 18_000;

type TextItem = { str?: string };
type PdfPage = { getTextContent(): Promise<{ items: TextItem[] }> };
type PdfDoc = { numPages: number; getPage(n: number): Promise<PdfPage> };

async function read(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) return "";
  const data = new Uint8Array(await res.arrayBuffer());
  const pdfjs = await import("pdfjs-dist/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = (await pdfjs.getDocument({
    data,
    isEvalSupported: false,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
    wasmUrl: "/pdfjs/wasm/",
    iccUrl: "/pdfjs/iccs/",
  }).promise) as unknown as PdfDoc;

  const parts: string[] = [];
  const last = Math.min(doc.numPages, 24);
  for (let n = 1; n <= last; n++) {
    const page = await doc.getPage(n);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => item.str ?? "")
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (text) parts.push(text);
    if (parts.join("\n").length > LIMIT) break;
  }
  return parts.join("\n").slice(0, LIMIT);
}

export function markSchemeText(slug: string): Promise<string> {
  const key = slug;
  const cached = cache.get(key);
  if (cached) return cached;
  const job = read(`/api/paper-file/${slug}?type=ms`).catch(() => "");
  cache.set(key, job);
  return job;
}
