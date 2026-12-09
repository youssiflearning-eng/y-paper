/**
 * Where y-Paper's AI runs: the keys, the models, the fallback order and the
 * one call that talks to a service. Nothing here ever reaches the browser -
 * the student only ever reads "y-Paper's AI".
 */
export type Target = {
  kind: "google" | "compatible";
  key: string;
  base: string;
  model: string;
};

export function splitList(value: string | undefined): string[] {
  if (!value) return [];
  const out: string[] = [];
  for (const part of value.split(/[\s,;]+/)) {
    // a pasted value may arrive as KEY=value, "value", or ["value"]
    const v = part
      .replace(/^["'\[\]{}]+/, "")
      .replace(/["'\[\]{}]+$/, "")
      .replace(/^[A-Za-z0-9_]{3,}=/, "")
      .trim();
    if (v.length > 8) out.push(v);
  }
  return out;
}

export function keysOf(names: string[]): string[] {
  const out = new Set<string>();
  for (const name of names) {
    for (const key of splitList(process.env[name])) out.add(key);
  }
  return [...out];
}

export const GOOGLE_KEYS = [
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

export const GROQ_KEYS = ["GROQ_API_KEYS", "GROQ_API_KEY", "groq", "GROQ"];
export const NIM_KEYS = ["NIM_API_KEYS", "NIM_API_KEY", "NIM", "nim", "NVIDIA_API_KEYS", "NVIDIA_API_KEY"];

export function modelsFrom(value: string | undefined, fallback: string[]): string[] {
  const given = (value ?? "")
    .split(/[\s,;]+/)
    .map((v) => v.trim())
    .filter(Boolean);
  return given.length ? given : fallback;
}

export function aiTargets(): Target[] {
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
export const RETRY_ON = new Set([400, 401, 403, 404, 408, 409, 429, 500, 502, 503, 504]);
export const RATE_LIMIT = new Set([429, 503]);

/** a target that has just run out of quota is left alone for a minute */
export const COOLED = new Map<string, number>();
export const COOLDOWN_MS = 60_000;

/** one page never waits on more than this many targets, or for longer than this
 *  (a target that is out of quota answers in a few hundred milliseconds, so a
 *  long list is cheap to walk; the budget is what stops a page hanging) */
export const MAX_TRIES = 12;
export const BUDGET_MS = 52_000;
export const TRY_MS = 15_000;

/** Gemini, Groq, NIM, Gemini, Groq, NIM... so every service gets an early turn. */
export function interleave(targets: Target[]): Target[] {
  const buckets = new Map<string, Target[]>();
  for (const t of targets) {
    const list = buckets.get(t.kind + t.base) ?? [];
    list.push(t);
    buckets.set(t.kind + t.base, list);
  }
  const lists = [...buckets.values()];
  const out: Target[] = [];
  for (let i = 0; out.length < targets.length; i += 1) {
    for (const list of lists) {
      if (list[i]) out.push(list[i]);
    }
  }
  return out;
}

export function targetId(t: Target): string {
  return `${t.kind}:${t.key}:${t.model}`;
}

/** One question to one target. Never throws. */
export async function ask(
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
          maxOutputTokens: 4096,
          ...(plain ? {} : { responseMimeType: "application/json" }),
          ...(/^gemini-2\.5/.test(t.model) && !plain ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
      signal: AbortSignal.timeout(TRY_MS),
    });
    if (res.status === 400) {
      const retry = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }, { inline_data: { mime_type: mime, data } }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 4096 },
        }),
        signal: AbortSignal.timeout(TRY_MS),
      });
      return { status: retry.status, body: await retry.text() };
    }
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

/** A short, safe code from an error body: no key, no service name, no URL. */
export function reasonOf(status: number, body: string): string {
  if (status === 0) return "no_answer";
  try {
    const payload = JSON.parse(body) as {
      error?: { code?: string | number; status?: string; type?: string; message?: string };
    };
    const err = payload.error ?? {};
    const code =
      (typeof err.code === "string" && err.code) ||
      (typeof err.status === "string" && err.status) ||
      (typeof err.type === "string" && err.type) ||
      "";
    const text = String(code || "").slice(0, 32);
    if (text) return text;
    const message = String(err.message ?? "").toLowerCase();
    if (message.includes("api key")) return "key_rejected";
    if (message.includes("model")) return "model_rejected";
    if (message.includes("quota")) return "quota";
    return "no_detail";
  } catch {
    return "unreadable_body";
  }
}

/** The JSON answer, whichever shape the service replied in. */
export function answerText(t: Target, body: string): string {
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
