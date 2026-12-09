import { findPaperBySlug, paperSlug } from "@/lib/catalogue";
import { paperFiles } from "@/lib/paperLinks";

/**
 * Serves a paper's PDF to our own reader.
 *
 * The file itself lives on Physics & Maths Tutor. It is streamed through here
 * so the reader can show it inside the app instead of sending the student off
 * to another tab, and so a host that forbids being framed cannot break the
 * viewer. Nothing is stored: every request is a pass-through, and only files
 * already in our catalogue can be asked for.
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36";

export const runtime = "nodejs";

export async function GET(request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const paper = findPaperBySlug(slug);
  if (!paper) return new Response("That is not a paper in the catalogue.", { status: 404 });

  const files = paperFiles(paper);
  const type = new URL(request.url).searchParams.get("type") === "ms" ? "ms" : "qp";
  const source = files?.[type];
  if (!source) {
    return new Response("No file is linked for this paper yet.", { status: 404 });
  }

  const range = request.headers.get("range");
  let upstream: Response;
  try {
    upstream = await fetch(source, {
      headers: {
        "user-agent": UA,
        accept: "application/pdf,*/*",
        ...(range ? { range } : {}),
      },
      redirect: "follow",
      signal: AbortSignal.timeout(25_000),
      // the file never changes once a session is published
      next: { revalidate: 604_800 },
    });
  } catch {
    return new Response("Physics & Maths Tutor did not answer. Try again in a moment.", { status: 502 });
  }

  if (!upstream.ok && upstream.status !== 206) {
    return new Response("That file is no longer on Physics & Maths Tutor.", { status: 502 });
  }

  const headers = new Headers();
  headers.set("content-type", "application/pdf");
  headers.set("content-disposition", `inline; filename="${paperSlug(paper)}-${type}.pdf"`);
  headers.set("cache-control", "public, max-age=3600, s-maxage=604800, stale-while-revalidate=86400");
  const length = upstream.headers.get("content-length");
  if (length) headers.set("content-length", length);
  const contentRange = upstream.headers.get("content-range");
  if (contentRange) headers.set("content-range", contentRange);
  if (upstream.headers.get("accept-ranges") || upstream.status === 206) headers.set("accept-ranges", "bytes");

  return new Response(upstream.body, { status: upstream.status === 206 ? 206 : 200, headers });
}
