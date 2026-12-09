import { NextResponse } from "next/server";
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

function apiKey(): string | null {
  return (
    process.env.GEMINI_API_KEY ??
    process.env.GOOGLE_API_KEY ??
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ??
    process.env.MARKING_API_KEY ??
    null
  );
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
  return NextResponse.json({ configured: Boolean(apiKey()), provider: "gemini" });
}

export async function POST(request: Request) {
  const key = apiKey();

  if (!key) {
    return NextResponse.json(
      {
        error: "marking_not_configured",
        message:
          "Marking is not switched on yet. Add GEMINI_API_KEY to this project and pages will be marked by the model; nothing is charged until that works.",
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

  const model = process.env.MARKING_MODEL ?? "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: instruction(input) }, { inline_data: { mime_type: mime, data } }],
          },
        ],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      return NextResponse.json(
        {
          error: "marking_failed",
          message: "The marking service did not answer. Nothing was charged.",
          detail: detail.slice(0, 400),
        },
        { status: 502 },
      );
    }

    const payload = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      const start = text.indexOf("{");
      const end = text.lastIndexOf("}");
      if (start < 0 || end <= start) {
        return NextResponse.json(
          { error: "marking_failed", message: "The marking service sent something unreadable. Nothing was charged." },
          { status: 502 },
        );
      }
      parsed = JSON.parse(text.slice(start, end + 1));
    }

    return NextResponse.json({ result: coerce(input, parsed) });
  } catch {
    return NextResponse.json(
      { error: "marking_failed", message: "The marking service could not be reached. Nothing was charged." },
      { status: 502 },
    );
  }
}
