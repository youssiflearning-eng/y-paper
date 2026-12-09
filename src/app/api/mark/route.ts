import { NextResponse } from "next/server";
import { bearer, resolveIdentity } from "@/lib/serverIdentity";
import { charge, refund } from "@/lib/quota";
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
type Target = {
  kind: "google" | "compatible";
  key: string;
  base: string;
  model: string;
};

function splitList(value: string | undefined): string[] {
  if (!value) return [];
  const out: string[] = [];
  for (const part of value.split(/[\s,;]+/)) {
    const v = part.trim();
    if (v.length > 8) out.push(v);
  }
  return out;
}

function keysOf(names: string[]): string[] {
  const out = new Set<string>();
  for (const name of names) {
    for (const key of splitList(process.env[name])) out.add(key);
  }
  return [...out];
}

const GOOGLE_KEYS = [
  "GEMINI_API_KEYS",
  "GEMINI_API_KEY",
  "Gemini",
  "GEMINI",
  "GOOGLE_API_KEYS",
  "GOOGLE_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEYS",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "MARKING_API_KEYS",
  "MARKING_API_KEY",
];

const GROQ_KEYS = ["GROQ_API_KEYS", "GROQ_API_KEY", "groq", "GROQ"];
const NIM_KEYS = ["NIM_API_KEYS", "NIM_API_KEY", "NIM", "nim", "NVIDIA_API_KEYS", "NVIDIA_API_KEY"];

function modelsFrom(value: string | undefined, fallback: string[]): string[] {
  const given = (value ?? "")
    .split(/[\s,;]+/)
    .map((v) => v.trim())
    .filter(Boolean);
  return given.length ? given : fallback;
}

function aiTargets(): Target[] {
  const out: Target[] = [];

  // Gemini reads handwriting best, so its keys are tried first
  for (const model of modelsFrom(process.env.MARKING_MODEL, ["gemini-2.5-flash", "gemini-2.0-flash"]).slice(0, 2)) {
    for (const key of keysOf(GOOGLE_KEYS)) out.push({ kind: "google", key, base: "", model });
  }

  const groqModels = modelsFrom(process.env.GROQ_MODEL, [
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "meta-llama/llama-4-maverick-17b-128e-instruct",
  ]);
  for (const model of groqModels.slice(0, 2)) {
    for (const key of keysOf(GROQ_KEYS)) {
      out.push({ kind: "compatible", key, base: "https://api.groq.com/openai/v1", model });
    }
  }

  const nimModels = modelsFrom(process.env.NIM_MODEL, [
    "meta/llama-3.2-90b-vision-instruct",
    "microsoft/phi-3.5-vision-instruct",
  ]);
  for (const model of nimModels.slice(0, 2)) {
    for (const key of keysOf(NIM_KEYS)) {
      out.push({ kind: "compatible", key, base: "https://integrate.api.nvidia.com/v1", model });
    }
  }

  return out;
}

/** Errors worth moving on from: quota, bad key, missing model, overload. */
const RETRY_ON = new Set([400, 401, 403, 404, 408, 409, 429, 500, 502, 503, 504]);
const RATE_LIMIT = new Set([429, 503]);

/** a target that has just run out of quota is left alone for a minute */
const COOLED = new Map<string, number>();
const COOLDOWN_MS = 60_000;

/** one page never waits on more than this many targets, or for longer than this
 *  (a target that is out of quota answers in a few hundred milliseconds, so a
 *  long list is cheap to walk; the budget is what stops a page hanging) */
const MAX_TRIES = 12;
const BUDGET_MS = 42_000;
const TRY_MS = 20_000;

function targetId(t: Target): string {
  return `${t.kind}:${t.key}:${t.model}`;
}

/** One question to one target. Never throws. */
async function ask(
  t: Target,
  prompt: string,
  mime: string,
  data: string,
  plain = false,
): Promise<{ status: number; body: string }> {
  if (t.kind === "google") {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${t.model}:generateContent?key=${encodeURIComponent(t.key)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }, { inline_data: { mime_type: mime, data } }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          ...(plain ? {} : { responseMimeType: "application/json" }),
        },
      }),
      signal: AbortSignal.timeout(TRY_MS),
    });
    return { status: res.status, body: await res.text() };
  }

  const messages = [
    {
      role: "user",
      content: [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: `data:${mime};base64,${data}` } },
      ],
    },
  ];

  const send = async (strict: boolean) => {
    const res = await fetch(`${t.base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${t.key}` },
      body: JSON.stringify({
        model: t.model,
        temperature: 0.2,
        ...(strict ? { response_format: { type: "json_object" } } : {}),
        messages,
      }),
      signal: AbortSignal.timeout(TRY_MS),
    });
    return { status: res.status, body: await res.text() };
  };

  const first = await send(true);
  // some models do not take a JSON mode flag; ask again plainly before moving on
  if (first.status === 400) return send(false);
  return first;
}

/** The JSON answer, whichever shape the service replied in. */
function answerText(t: Target, body: string): string {
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return "";
  }
  if (t.kind === "google") {
    const p = payload as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return p.candidates?.[0]?.content?.parts?.map((part) => part.text ?? "").join("") ?? "";
  }
  const p = payload as { choices?: { message?: { content?: string | { text?: string }[] } }[] };
  const content = p.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((part) => part?.text ?? "").join("");
  return "";
}

function instruction(input: Incoming): string {
  const paper = input.paper ?? {};
  const questions = (input.questions ?? [])
    .map((q) => {
      const scheme = q.scheme?.length ? `\nMark scheme points: ${q.scheme.join(" | ")}` : "";
      return `Q${q.number} (${q.marks} mark${q.marks === 1 ? "" : "s"}): ${q.prompt}${scheme}`;
    })
    .join("\n\n");

  const scheme = (input.markScheme ?? "").trim().slice(0, 20_000);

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
    "Give one row for every question that has an answer space on this page, in the order it is printed, including a question the student left blank (state \"unmarked\", awarded 0). Put the mark allowance printed beside the question in \"marks\", and a few words of the printed question in \"question\".",
    'Set state to "full" when all marks are earned, "lost" when some are, "zero" when the answer is present but earns nothing, "differs" when the answer contradicts the mark scheme in a way that costs the mark (for example the wrong form or the wrong direction), and "unmarked" when there is no writing at all.',
    "Never invent writing the student did not do. If the image is unclear for a question, say so in the tip and use state \"lost\" with the marks you can defend.",
    "",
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
  return NextResponse.json({ configured: aiTargets().length > 0, ai: "y-Paper's AI" });
}

export async function POST(request: Request) {
  const targets = aiTargets();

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

  if (who && !who.owner && token) {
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
  // the list until one of them marks the page
  const now = Date.now();
  const ready = targets.filter((t) => (COOLED.get(targetId(t)) ?? 0) <= now);
  const pool = ready.length ? ready : targets;
  const start = rotation++ % pool.length;
  const order = pool.map((_, i) => pool[(start + i) % pool.length]);

  const deadline = now + BUDGET_MS;
  let lastStatus = 0;
  let answered = "";
  let tried = 0;

  for (const target of order) {
    if (tried >= MAX_TRIES || Date.now() > deadline) break;
    tried += 1;

    let reply: { status: number; body: string };
    try {
      reply = await ask(target, instruction(input), mime, data);
    } catch {
      lastStatus = 0;
      continue;
    }

    if (reply.status < 200 || reply.status >= 300) {
      lastStatus = reply.status;
      if (RATE_LIMIT.has(reply.status)) COOLED.set(targetId(target), Date.now() + COOLDOWN_MS);
      console.error(`marking: attempt ${tried} answered ${reply.status}`);
      if (RETRY_ON.has(reply.status)) continue;
      break;
    }

    let text = answerText(target, reply.body);
    if (!text.trim() && target.kind === "google") {
      // some of these models answer an empty part when they are forced into
      // JSON mode; ask the same one again, plainly, before leaving it
      try {
        const again = await ask(target, instruction(input), mime, data, true);
        if (again.status >= 200 && again.status < 300) text = answerText(target, again.body);
      } catch {
        /* the next target will do */
      }
    }
    if (!text.trim()) {
      // answered, but with nothing usable: the next key may do better
      lastStatus = 0;
      continue;
    }
    answered = text;
    lastStatus = 200;
    break;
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
