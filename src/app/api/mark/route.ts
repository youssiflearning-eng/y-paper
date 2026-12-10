import { NextResponse } from "next/server";
import { bearer, resolveIdentity } from "@/lib/serverIdentity";
import { charge, refund } from "@/lib/quota";
import { OWNER_PAYS } from "@/lib/owner";
import {
  BUDGET_MS,
  COOLED,
  COOLDOWN_MS,
  DEAD,
  DEAD_MS,
  isDead,
  MAX_TRIES,
  RATE_LIMIT,
  FASTEST,
  aiTargets,
  hasKeys,
  answerText,
  ask,
  interleave,
  reasonOf,
  tagOf,
  targetId,
  type Target,
} from "@/lib/ai";
import type { MarkResult, MarkRow, MarkState } from "@/lib/marking";

export const runtime = "nodejs";
export const maxDuration = 60;

type IncomingQuestion = {
  number: number;
  title: string;
  prompt: string;
  marks: number;
  model?: string;
  scheme?: string[];
  options?: string[];
};

type Incoming = {
  paper?: { code?: string; subject?: string; session?: string; number?: number; variant?: number };
  page?: number;
  questions?: IncomingQuestion[];
  /** the official scheme, read as text from the paper's own mark scheme PDF */
  markScheme?: string;
  image?: string;
};

const STATE_VALUES: MarkState[] = ["full", "lost", "zero", "differs", "unmarked"];

/** which key the next page starts on */
let rotation = 0;

/**
 * Where y-Paper's AI can run.
 *
 * Every key that has been given becomes a target, and each key can be paired
 * with one or two models (the second is tried if the first name is not
 * available to that account). Keys may be given under any of the names below,
 * and one name may hold a whole list separated by commas, spaces or newlines.
 *
 * None of this reaches the browser: which service answers, which key, and which
 * model all stay on the server. The student only ever reads "y-Paper's AI".
 */
function instruction(input: Incoming): string {
  const paper = input.paper ?? {};
  const questions = (input.questions ?? [])
    .map((q) => {
      const scheme = q.scheme?.length ? `\nMark scheme points: ${q.scheme.join(" | ")}` : "";
      return `Q${q.number} (${q.marks} mark${q.marks === 1 ? "" : "s"}): ${q.prompt}${scheme}`;
    })
    .join("\n\n");

  const scheme = (input.markScheme ?? "").trim().slice(0, 16_000);

  return [
    "You are a Cambridge IGCSE examiner marking one handwritten page.",
    `Paper ${paper.code ?? ""} ${paper.number ? `paper ${paper.number}` : ""} variant ${paper.variant ?? ""}, ${paper.session ?? ""}, page ${input.page ?? 1}.`,
    "",
    "The image is the student's handwriting, taken from their page. It may be faint, slanted, crossed out or partly outside the answer space. Read it as an examiner would.",
    "",
    questions
      ? `Questions on this page:\n${questions}`
      : "The questions are printed on the page in the image. Read each printed question and its mark allowance, then match it to the same question in the official mark scheme below, then mark the student's writing for it.",
    "",
    scheme
      ? [
          "The official mark scheme for this paper is below, exactly as Cambridge printed it. Mark against its wording: a mark is earned only by a point it states, and where it lists acceptable alternatives, accept any of them.",
          "",
          scheme,
          "",
        ].join("\n")
      : "The official mark scheme could not be read for this paper, so use the standard examiner points for these questions and say plainly in the tip when a judgement is examiner-style rather than scheme wording.",
    "Mark each question against its mark scheme points. Award a point only for a statement that earns it; do not award for restating the question, for a crossed out answer, or for a blank.",
    "Work like an examiner, in this order, for every question on the page: (1) read the printed question number and the mark allowance printed beside it; (2) find that question in the mark scheme and read the points it lists; (3) read what the student actually wrote, word by word, including crossings out; (4) award each scheme point only if the student's own words earn it, and write that point into \"points\" with awarded true or false; (5) count \"awarded\" from those points and never from an impression of the answer.",
    "Be strict but not mean. A word that is misspelt but clear earns its point. A number with the right value and the wrong unit loses the unit's point only. An answer that is right in a different form the scheme allows earns full marks. An answer that is wrong, or contradicts the scheme, earns nothing for that point and the state is \"differs\" when the mistake is one of form or direction.",
    "Illegible writing is not a wrong answer: mark what can be read, and say in \"why\" that a word could not be read. Never credit a student with a point they did not write, and never invent a question that is not printed on the page.",
    "Before you reply, check every row once: awarded is not more than marks, state agrees with awarded, every lost mark has a \"costYou\" line, and the number of rows equals the number of questions printed on this page.",
    "Give one row for every question that has an answer space on this page, in the order it is printed, including a question the student left blank (state \"unmarked\", awarded 0). Put the mark allowance printed beside the question in \"marks\", and a few words of the printed question in \"question\".",
    'Set state to "full" when all marks are earned, "lost" when some are, "zero" when the answer is present but earns nothing, "differs" when the answer contradicts the mark scheme in a way that costs the mark (for example the wrong form or the wrong direction), and "unmarked" when there is no writing at all.',
    "Never invent writing the student did not do. If the image is unclear for a question, say so in the tip and use state \"lost\" with the marks you can defend.",
    "",
    "Keep every field short: \"why\" at most 12 words, \"costYou\" at most 10, \"tip\" at most 15, \"yourAnswer\" at most 20, and \"model\" at most two sentences. Short answers are marked and shown faster, and nothing is gained by long ones.",
    "Reply with JSON only, in this shape:",
    '{"rows":[{"number":1,"marks":3,"question":"the printed question, briefly","awarded":2,"state":"lost","yourAnswer":"what they wrote, briefly","schemeSays":"the scheme line that earned or lost the mark","why":"one sentence on the decision","costYou":"what the lost mark cost, empty when full","model":"the model answer, one or two sentences","tip":"one line of advice","points":[{"text":"mark scheme point","awarded":true}]}]}',
  ].join("\n");
}

function coerce(input: Incoming, raw: unknown): MarkResult {
  const rowsIn = (raw as { rows?: unknown[] })?.rows ?? [];
  const byNumber = new Map<number, Record<string, unknown>>();
  for (const item of rowsIn) {
    const row = item as Record<string, unknown>;
    const n = Number(row.number);
    if (Number.isFinite(n)) byNumber.set(n, row);
  }

  type Spec = {
    number: number;
    title: string;
    prompt: string;
    marks: number;
    modelText?: string;
    options?: string[];
  };

  // On a real paper nothing structured is sent: the questions are printed on the
  // page, so the model returns them as it read them. Every row it returns is a
  // question with an answer space, with its printed mark allowance.
  const specs: Spec[] =
    input.questions && input.questions.length
      ? input.questions.map((q) => ({
          number: q.number,
          title: q.title,
          prompt: q.prompt,
          marks: q.marks,
          modelText: q.model,
          options: q.options,
        }))
      : [...byNumber.entries()]
          .sort((a, b) => a[0] - b[0])
          .map(([number, row]) => {
            const marks = Math.max(1, Math.min(20, Number(row.marks) || Number(row.awarded) || 1));
            return {
              number,
              title: `Question ${number}`,
              prompt: String(row.question ?? ""),
              marks,
            };
          });

  const rows: MarkRow[] = specs.map((q) => {
    const got = byNumber.get(q.number) ?? {};
    const awarded = Math.max(0, Math.min(q.marks, Number(got.awarded) || 0));
    const stateRaw = String(got.state ?? "");
    const state: MarkState = STATE_VALUES.includes(stateRaw as MarkState)
      ? (stateRaw as MarkState)
      : awarded >= q.marks
        ? "full"
        : awarded > 0
          ? "lost"
          : "zero";
    const points = Array.isArray(got.points)
      ? (got.points as { text?: unknown; awarded?: unknown }[]).map((p) => ({
          text: String(p.text ?? ""),
          awarded: Boolean(p.awarded),
        }))
      : [];
    return {
      number: q.number,
      title: q.title,
      prompt: q.prompt,
      marks: q.marks,
      awarded,
      state,
      points,
      costYou: String(got.costYou ?? ""),
      model: String(got.model ?? q.modelText ?? ""),
      tip: String(got.tip ?? ""),
      yourAnswer: got.yourAnswer ? String(got.yourAnswer) : undefined,
      schemeSays: got.schemeSays ? String(got.schemeSays) : undefined,
      why: got.why ? String(got.why) : undefined,
      hasInk: Boolean(got.yourAnswer),
      options: q.options,
    };
  });

  const total = rows.reduce((sum, r) => sum + r.awarded, 0);
  const available = rows.reduce((sum, r) => sum + r.marks, 0);
  return {
    rows,
    total,
    available,
    usedScheme: Boolean((input.markScheme ?? "").trim()),
    lostCount: rows.filter((r) => r.state === "lost" || r.state === "zero").length,
    differsCount: rows.filter((r) => r.state === "differs").length,
    markedAt: Date.now(),
  };
}

export async function GET() {
  // the count of model names the services actually offered, so a bad reading of
  // a model list is visible without a paper. No key, service or name is sent.
  let models = 0;
  try {
    models = new Set((await aiTargets()).map((t) => t.model)).size;
  } catch {
    models = 0;
  }
  return NextResponse.json({ configured: hasKeys(), models, ai: "y-Paper's AI" });
}

export async function POST(request: Request) {
  const targets = await aiTargets();

  if (!targets.length) {
    return NextResponse.json(
      {
        error: "marking_not_configured",
        message:
          "Marking is not switched on yet. Add a key for y-Paper's AI to this project and pages will be marked; nothing is charged until that works.",
      },
      { status: 501 },
    );
  }

  let input: Incoming;
  try {
    input = (await request.json()) as Incoming;
  } catch {
    return NextResponse.json({ error: "bad_request", message: "The page could not be read." }, { status: 400 });
  }

  if (!input.image) {
    return NextResponse.json(
      { error: "empty_page", message: "There was no writing on this page to mark." },
      { status: 400 },
    );
  }

  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(input.image);
  if (!match) {
    return NextResponse.json({ error: "bad_image", message: "The page image was not a picture." }, { status: 400 });
  }
  const mime = `image/${match[1]}`;
  const data = match[2];

  // who is asking is decided by the token the browser already holds, never by
  // the page. If it cannot be read, the page is still marked - it is simply not
  // counted - because a check must never stand between a student and their mark.
  const { identity: who, reason } = await resolveIdentity(request);
  const token = bearer(request);
  let charged = false;
  let left: number | "unlimited" | null = null;

  // the owner is unlimited unless the site has been told otherwise
  const mustPay = Boolean(who) && (!who?.owner || OWNER_PAYS);

  if (who && mustPay && token) {
    const spend = await charge(who.uid, token);
    if (!spend.ok) {
      const empty = spend.reason === "empty";
      return NextResponse.json(
        {
          error: empty ? "no_credits" : "credit_error",
          message: empty
            ? "That is all five credits for today. Writing is still free; marking comes back after midnight."
            : "The credit could not be recorded, so nothing was marked and nothing was charged.",
        },
        { status: empty ? 402 : 503 },
      );
    }
    charged = true;
    left = spend.remaining;
  } else if (!who) {
    console.warn(`marking: unverified caller (${reason}); page marked and not charged`);
  }
  const giveBack = async () => {
    if (charged && token && who) await refund(who.uid, token);
  };

  // start somewhere different each time, so every key shares the load, then walk
  // the list until one of them marks the page. The services are interleaved
  // first, so one slow service cannot use up the whole budget before the next
  // is even tried.
  const now = Date.now();
  // a name that answered "not found" is not offered again, and one that just ran
  // out of quota rests; but a page is never left with a two-name walk, so if the
  // good names are few everything comes back into play
  const resting = targets.filter((t) => (COOLED.get(targetId(t)) ?? 0) <= now);
  const living = targets.filter((t) => !isDead(t, now));
  const alive = living.length >= 4 ? living : targets;
  const preferred = alive.filter((t) => resting.includes(t));
  const ready = preferred.length >= 3 ? preferred : alive;
  const pool = interleave(ready.length ? ready : targets);
  const start = rotation++ % pool.length;
  const order = pool.map((_, i) => pool[(start + i) % pool.length]);

  const deadline = now + BUDGET_MS;
  const attempts: string[] = [];
  const prompt = instruction(input);

  /** one attempt at one target: the text it answered with, or null */
  const attempt = async (target: Target): Promise<string | null> => {
    let reply: { status: number; body: string };
    try {
      reply = await ask(target, prompt, mime, data);
    } catch {
      attempts.push("timeout");
      return null;
    }

    // a per-minute throttle usually clears in a second or two; waiting once is
    // cheaper than spending the rest of the page on other services
    if (reply.status === 429 && Date.now() + 2_000 < deadline) {
      await new Promise((done) => setTimeout(done, 1_600));
      try {
        const again = await ask(target, prompt, mime, data, true);
        if (again.status >= 200 && again.status < 300) {
          const text = answerText(target, again.body);
          if (text.trim()) return text;
        }
      } catch {
        /* the walk below will say what happened */
      }
    }

    if (reply.status < 200 || reply.status >= 300) {
      attempts.push(`${tagOf(target)} ${reply.status} ${reasonOf(reply.status, reply.body)}`.trim());
      if (RATE_LIMIT.has(reply.status)) COOLED.set(targetId(target), Date.now() + COOLDOWN_MS);
      if (reply.status === 404 || reply.status === 410) DEAD.set(targetId(target), Date.now() + DEAD_MS);
      console.error(`marking: an attempt answered ${reply.status}`);
      return null;
    }

    let text = answerText(target, reply.body);
    if (!text.trim()) {
      // an empty part in JSON mode: ask the same one again, plainly
      try {
        const again = await ask(target, prompt, mime, data, true);
        if (again.status >= 200 && again.status < 300) text = answerText(target, again.body);
      } catch {
        /* the next target will do */
      }
    }
    if (!text.trim()) {
      attempts.push(`${reply.status} empty`);
      return null;
    }
    return text;
  };

  /** resolves with the first usable answer of a batch; the rest are left to finish */
  const firstAnswer = (targets: Target[]) =>
    new Promise<{ text: string; target: Target } | null>((resolve) => {
      if (!targets.length) {
        resolve(null);
        return;
      }
      let left = targets.length;
      for (const target of targets) {
        void attempt(target).then((text) => {
          if (text) {
            resolve({ text, target });
            return;
          }
          left -= 1;
          if (left === 0) resolve(null);
        });
      }
    });

  const wait = (ms: number) => new Promise<null>((resolve) => setTimeout(() => resolve(null), ms));

  // Asked in widening waves, three and a half seconds apart: two channels, then
  // two more, then two more. The moment any of them answers the page, that
  // answer is used and the page is not held for the others.
  let answered = "";
  let lastStatus = 0;
  const inFlight: Promise<{ text: string; target: Target } | null>[] = [];

  for (let at = 0; at < order.length; at += 2) {
    if (Date.now() > deadline) break;
    inFlight.push(firstAnswer(order.slice(at, at + 2)));
    const won = await Promise.race([...inFlight, wait(3_500)]);
    if (won) {
      answered = won.text;
      lastStatus = 200;
      // remember the model that answered, and ask it first next time
      FASTEST.set(`${won.target.kind}:${won.target.base}`, won.target.model);
      break;
    }
  }

  // Nothing answered. Give the best names one more go before refusing: a throttle
  // that was a minute old clears, and a wait is cheaper than a lost page.
  if (!answered && Date.now() + 12_000 < deadline) {
    await new Promise((done) => setTimeout(done, 1_500));
    for (const target of order.slice(0, 4)) {
      if (Date.now() > deadline) break;
      const text = await attempt(target);
      if (text) {
        answered = text;
        lastStatus = 200;
        FASTEST.set(`${target.kind}:${target.base}`, target.model);
        break;
      }
    }
  }

  if (lastStatus !== 200) {
    await giveBack();
    const quota = RATE_LIMIT.has(lastStatus);
    return NextResponse.json(
      {
        error: "marking_failed",
        message: quota
          ? "y-Paper's AI is busy right now. Nothing was charged — press Mark again in a moment."
          : "y-Paper's AI did not answer. Nothing was charged.",
        attempts: attempts.slice(0, 12),
      },
      { status: 502 },
    );
  }

  try {
    const text = answered;

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      const from = text.indexOf("{");
      const to = text.lastIndexOf("}");
      if (from < 0 || to <= from) {
        await giveBack();
        return NextResponse.json(
          { error: "marking_failed", message: "y-Paper's AI sent something unreadable. Nothing was charged." },
          { status: 502 },
        );
      }
      parsed = JSON.parse(text.slice(from, to + 1));
    }

    return NextResponse.json({
      result: coerce(input, parsed),
      credits: left,
      counted: who ? (who.owner ? "owner" : "charged") : "unverified",
    });
  } catch {
    await giveBack();
    return NextResponse.json(
      { error: "marking_failed", message: "y-Paper's AI sent something unreadable. Nothing was charged." },
      { status: 502 },
    );
  }
}
