import { NextResponse } from "next/server";
import { identityFrom } from "@/lib/serverIdentity";
import { aiTargets, ask, interleave, reasonOf } from "@/lib/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** A 1×1 white PNG: the smallest thing that proves a service can see an image. */
const TINY_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/**
 * The owner's own check on marking, one channel at a time.
 *
 * It sends a one-pixel image and one line of text to each channel and reports
 * what came back: whether the key is accepted, whether the model exists, and
 * how long it took. Status codes and short error codes only — no key, no
 * service name, no model name ever leaves the server, even to the owner.
 */
export async function POST(request: Request) {
  const who = await identityFrom(request);
  if (!who || !who.owner) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const targets = interleave(await aiTargets()).slice(0, 9);
  const prompt = 'Reply with this JSON and nothing else: {"ok":true}';

  const results = await Promise.all(
    targets.map(async (_target, index) => {
      const started = Date.now();
      try {
        const reply = await ask(_target, prompt, "image/png", TINY_PNG);
        const answered = reply.status >= 200 && reply.status < 300;
        return {
          channel: index + 1,
          status: reply.status,
          why: answered ? "answered" : reasonOf(reply.status, reply.body),
          ms: Date.now() - started,
          answered,
        };
      } catch {
        return { channel: index + 1, status: 0, why: "timeout", ms: Date.now() - started, answered: false };
      }
    }),
  );

  return NextResponse.json(
    {
      channels: results.length,
      answered: results.filter((r) => r.answered).length,
      results,
      checkedAt: Date.now(),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
