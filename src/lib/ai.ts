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

/** One service and the keys it was given. */
type Service = { kind: Target["kind"]; base: string; keys: string[] };

const GROQ_BASE = "https://api.groq.com/openai/v1";
const NIM_BASE = "https://integrate.api.nvidia.com/v1";

export function services(): Service[] {
  return [
    { kind: "google" as const, base: "", keys: keysOf(GOOGLE_KEYS) },
    { kind: "compatible" as const, base: GROQ_BASE, keys: keysOf(GROQ_KEYS) },
    { kind: "compatible" as const, base: NIM_BASE, keys: keysOf(NIM_KEYS) },
  ].filter((s) => s.keys.length > 0);
}

export function hasKeys(): boolean {
  return services().length > 0;
}

/**
 * Model names are the one thing that rots: a name that answered last term is a
 * 404 this term, and a retired one is a 410. So nothing here is trusted for
 * long - each service is asked what it actually offers, and the answer is kept
 * for ten minutes. Asking is cheap; a dead model name is not.
 */
const MODEL_CACHE = new Map<string, { at: number; models: string[] }>();
const DISCOVER_MS = 4_000;
const CACHE_MS = 10 * 60_000;

const GOOGLE_NO = /(embedding|aqa|imagen|veo|tts|audio|live|learnlm|image)/i;
const VISION =
  /(vision|multimodal|llama-4|scout|maverick|vl|llava|vila|pixtral|kosmos|idefics|internvl|molmo|gemma-3|gpt-4o|gpt-4\.1|gpt-5)/i;
const NOT_VISION = /(whisper|tts|embed|guard|rerank|safety|moderation)/i;

function scoreGoogle(id: string): number {
  let score = 0;
  if (/flash/i.test(id)) score += 40;
  if (/lite/i.test(id)) score -= 4;
  if (/pro/i.test(id)) score += 8;
  if (/(exp|preview|experimental|thinking|tts|image)/i.test(id)) score -= 30;
  // the plain GA names are the ones a free key can actually call; the newest
  // preview is often the one that answers 429 RESOURCE_EXHAUSTED
  if (/^gemini-\d+(\.\d+)?-flash$/.test(id)) score += 18;
  const version = /(\d+(?:\.\d+)?)/.exec(id);
  if (version) score += Math.min(9, Number(version[1]));
  return score;
}

function scoreVision(id: string): number {
  let score = 0;
  if (/llama-4/i.test(id)) score += 20;
  if (/gpt-5/i.test(id)) score += 22;
  if (/gpt-4\.1/i.test(id)) score += 16;
  if (/gpt-4o/i.test(id)) score += 12;
  if (/qwen3|qwen-3/i.test(id)) score += 18;
  if (/nemotron/i.test(id)) score += 14;
  if (/(^|[^a-z])(vl|vision)/i.test(id)) score += 6;
  if (/instruct/i.test(id)) score += 2;
  if (/preview|exp|deprecat/i.test(id)) score -= 6;
  const version = /(\d+(?:\.\d+)?)/.exec(id);
  if (version) score += Math.min(8, Number(version[1]) / 8);
  return score;
}

function rank(service: Service, ids: string[]): string[] {
  const clean = [...new Set(ids.map((id) => id.replace(/^models\//, "").trim()).filter(Boolean))];
  if (service.kind === "google") {
    return clean.filter((id) => /gemini/i.test(id) && !GOOGLE_NO.test(id)).sort((a, b) => scoreGoogle(b) - scoreGoogle(a));
  }
  const usable = clean.filter((id) => !NOT_VISION.test(id));
  const vision = usable.filter((id) => VISION.test(id)).sort((a, b) => scoreVision(b) - scoreVision(a));
  // a name that cannot take an image answers 400 in a fifth of a second, so a
  // service's other models are worth keeping behind the vision ones: a model
  // list we filter too hard is a service we never use at all
  const rest = usable.filter((id) => !VISION.test(id)).sort((a, b) => scoreVision(b) - scoreVision(a));
  return [...vision, ...rest];
}

export async function discover(service: Service): Promise<string[]> {
  const cacheKey = `${service.kind}:${service.base}`;
  const hit = MODEL_CACHE.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.models;

  const key = service.keys[0];
  const url =
    service.kind === "google"
      ? `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`
      : `${service.base}/models`;
  try {
    const res = await fetch(url, {
      headers:
        service.kind === "google"
          ? { accept: "application/json" }
          : { accept: "application/json", authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(DISCOVER_MS),
      cache: "no-store",
    });
    if (!res.ok) return hit?.models ?? [];
    const body = (await res.json()) as {
      models?: { name?: string; supportedGenerationMethods?: string[] }[];
      data?: { id?: string }[];
    };
    const ids =
      service.kind === "google"
        ? (body.models ?? [])
            .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
            .map((m) => String(m.name ?? ""))
        : (body.data ?? []).map((m) => String(m.id ?? ""));
    const models = rank(service, ids);
    MODEL_CACHE.set(cacheKey, { at: Date.now(), models });
    return models;
  } catch {
    return hit?.models ?? [];
  }
}

/**
 * Names to try when a service's model list comes back empty or unusable: these
 * are the ones that answer for chat today. A name that has since been retired
 * costs one fast 404, which is cheap; having nothing to try is not.
 */
const LAST_RESORT: Record<string, string[]> = {
  google: ["gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"],
  [GROQ_BASE]: [
    "meta-llama/llama-4-scout-17b-16e-instruct",
    "meta-llama/llama-4-maverick-17b-128e-instruct",
    "qwen/qwen3-vl-32b-instruct",
  ],
  [NIM_BASE]: [
    "meta/llama-4-maverick-17b-128e-instruct",
    "microsoft/phi-4-multimodal-instruct",
    "meta/llama-3.2-11b-vision-instruct",
  ],
};

/** What the owner set by hand, if anything, for this service. */
function chosenByHand(service: Service): string[] {
  const value =
    service.kind === "google"
      ? process.env.MARKING_MODEL
      : service.base === GROQ_BASE
        ? process.env.GROQ_MODEL
        : process.env.NIM_MODEL;
  return modelsFrom(value, []);
}

/**
 * Every key becomes a target, paired with the models that service says it has.
 * A name set in the environment is tried first; the discovered ones follow, so
 * a retired name costs one fast 404 and never the page.
 */
export async function aiTargets(): Promise<Target[]> {
  const all = services();
  // ask every service at the same time: none of them should wait on another
  const found = await Promise.all(all.map(async (service) => ({ service, models: await discover(service) })));

  const out: Target[] = [];
  for (const { service, models } of found) {
    const wanted: string[] = [...chosenByHand(service)];
    for (const model of models) {
      if (!wanted.includes(model)) wanted.push(model);
    }
    if (wanted.length < 2) {
      // the service told us nothing usable, so name what is likely to answer
      for (const name of LAST_RESORT[service.kind === "google" ? "google" : service.base] ?? []) {
        if (!wanted.includes(name)) wanted.push(name);
      }
    }
    const fastest = FASTEST.get(`${service.kind}:${service.base}`);
    if (fastest && wanted.includes(fastest)) {
      wanted.splice(wanted.indexOf(fastest), 1);
      wanted.unshift(fastest);
    }
    // Groq and NIM answer "no such model" in a fifth of a second, so their lists
    // are walked wider; Gemini is slower per miss, so it stops at five
    const width = service.kind === "google" ? 5 : 6;
    for (const model of wanted.slice(0, width)) {
      for (const key of service.keys) {
        out.push({ kind: service.kind, key, base: service.base, model });
      }
    }
  }
  return out;
}

/** Errors worth moving on from: quota, bad key, missing model, overload. */
export const RETRY_ON = new Set([400, 401, 403, 404, 405, 408, 409, 410, 413, 415, 422, 429, 500, 502, 503, 504]);
export const RATE_LIMIT = new Set([429, 503]);

/** names a service has just refused as missing, for a few minutes only */
export const DEAD = new Map<string, number>();
export const DEAD_MS = 3 * 60_000;
export function isDead(t: Target, now = Date.now()): boolean {
  const until = DEAD.get(targetId(t));
  if (!until) return false;
  if (until > now) return true;
  DEAD.delete(targetId(t));
  return false;
}

/** the model that answered fastest last time, per service: asked first next time */
export const FASTEST = new Map<string, string>();

/** a target that has just run out of quota is left alone for a minute */
export const COOLED = new Map<string, number>();
export const COOLDOWN_MS = 45_000;

/** one page never waits on more than this many targets, or for longer than this
 *  (a target that is out of quota answers in a few hundred milliseconds, so a
 *  long list is cheap to walk; the budget is what stops a page hanging) */
export const MAX_TRIES = 20;
export const BUDGET_MS = 55_000;
export const TRY_MS = 12_000;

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
          temperature: 0,
          maxOutputTokens: 4096,
          ...(plain ? {} : { responseMimeType: "application/json" }),
          ...(/^gemini-2\.5/.test(t.model) && !plain ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      }),
      signal: AbortSignal.timeout(TRY_MS),
    });
    if (res.status === 404 || res.status === 410) {
      // the same model is sometimes served on v1 and not on v1beta; a 404 there
      // costs a fifth of a second, and can be the whole difference
      try {
        const alt = await fetch(
          `https://generativelanguage.googleapis.com/v1/models/${t.model}:generateContent?key=${encodeURIComponent(t.key)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: prompt }, { inline_data: { mime_type: mime, data } }] }],
              generationConfig: { temperature: 0, maxOutputTokens: 4096 },
            }),
            signal: AbortSignal.timeout(TRY_MS),
          },
        );
        if (alt.ok) return { status: alt.status, body: await alt.text() };
      } catch {
        /* fall through to the 404 we already have */
      }
    }
    if (res.status === 400) {
      const retry = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }, { inline_data: { mime_type: mime, data } }] }],
          generationConfig: { temperature: 0, maxOutputTokens: 4096 },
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
        temperature: 0,
        // a reasoning model left to think takes ten seconds to say six words;
        // marking is not a puzzle, so it is asked to answer, not to ponder
        ...(/gpt-oss|qwen3|qwen-3|deepseek|nemotron|reason/i.test(t.model) ? { reasoning_effort: "low" } : {}),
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
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(body) as Record<string, unknown>;
  } catch {
    return "unreadable_body";
  }
  const err = (payload.error ?? {}) as { code?: unknown; status?: unknown; type?: unknown; message?: unknown };
  const candidates = [
    err.code,
    err.status,
    err.type,
    payload.detail,
    payload.title,
    payload.message,
    err.message,
    payload.error,
  ];
  for (const raw of candidates) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    // a sentence still tells us what happened; a key never would
    const text = raw.replace(/\s+/g, " ").trim();
    const lower = text.toLowerCase();
    if (lower.includes("api key") || lower.includes("api_key") || lower.includes("credential")) {
      return "key_rejected";
    }
    if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("too many")) return "quota";
    return text.slice(0, 60);
  }
  return "no_detail";
}

/** One letter per service, so a failure line says which one refused. */
export function tagOf(t: Target): string {
  if (t.kind === "google") return "G";
  return t.base.includes("groq") ? "Q" : "N";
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
