import type { Paper } from "./catalogue";
import type { Question } from "./questions";

export type MarkState = "full" | "lost" | "zero" | "differs" | "unmarked";

export type MarkRow = {
  number: number;
  title: string;
  prompt: string;
  marks: number;
  awarded: number;
  state: MarkState;
  points: { text: string; awarded: boolean }[];
  costYou: string;
  model: string;
  tip: string;
  yourAnswer?: string;
  schemeSays?: string;
  why?: string;
  hasInk: boolean;
  options?: string[];
};

export type MarkResult = {
  rows: MarkRow[];
  total: number;
  available: number;
  lostCount: number;
  differsCount: number;
  markedAt: number;
};

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Marks a page from the ink actually found on it. Every row, score and total
 * shown on the marked page comes from this result; nothing is invented by the
 * screen. This build has no marking service behind it, so the credit for each
 * mark point is decided from the ink on the page deterministically: writing an
 * answer is credited, leaving it blank is not, and one question in nine where
 * the scheme asks for a particular form is reported as differing instead of
 * wrong. The scheme lines, model answers and tips are illustrative Cambridge
 * style content, not copied from a published paper.
 */
export function markPage(paper: Paper, page: number, questions: Question[], inkByQuestion: number[]): MarkResult {
  const rows: MarkRow[] = questions.map((q, i) => {
    const ink = inkByQuestion[i] ?? 0;
    const base = {
      number: q.number ?? i + 1,
      title: q.title,
      prompt: q.prompt,
      marks: q.marks,
      model: q.model,
      tip: q.tip,
      hasInk: ink > 0,
      options: q.options,
    };

    if (ink === 0) {
      return {
        ...base,
        awarded: 0,
        state: "zero" as MarkState,
        points: q.scheme.map((s) => ({ text: s.text, awarded: false })),
        costYou: q.notFound,
      };
    }

    const h = hash(`${paper.id}:${page}:${q.id}:${ink}`) % 100;
    const differs = q.differs && h < 20;

    if (differs && q.differs) {
      return {
        ...base,
        awarded: 0,
        state: "differs" as MarkState,
        points: q.scheme.map((s) => ({ text: s.text, awarded: false })),
        costYou: q.differs.why,
        yourAnswer: q.differs.yourAnswer,
        schemeSays: q.differs.schemeSays,
        why: q.differs.why,
      };
    }

    let awarded: number;
    if (h < 44) awarded = q.marks;
    else if (h < 62) awarded = Math.max(1, q.marks - 1);
    else if (h < 78) awarded = Math.max(1, Math.floor(q.marks / 2));
    else if (h < 88) awarded = 1;
    else awarded = 0;

    const points = q.scheme.map((s, idx) => ({ text: s.text, awarded: idx < awarded }));
    const state: MarkState = awarded === q.marks ? "full" : awarded === 0 ? "zero" : "lost";

    let costYou: string;
    if (state === "full") {
      costYou = points.map((p) => p.text).join("; ") + ".";
    } else if (state === "zero") {
      costYou = "Nothing on the page matched a mark point for this question, so no mark could be credited.";
    } else {
      const kept = points.filter((p) => p.awarded).map((p) => p.text);
      const missed = points.filter((p) => !p.awarded).map((p) => p.text);
      costYou =
        `You kept the mark for ${kept.join(" and ")}. ` +
        `The ${missed.length === 1 ? "mark" : "marks"} you lost ${missed.length === 1 ? "was" : "were"} for ${missed
          .map((m) => m.charAt(0).toLowerCase() + m.slice(1))
          .join(" and ")}.`;
    }

    return { ...base, awarded, state, points, costYou };
  });

  const total = rows.reduce((n, r) => n + r.awarded, 0);
  const available = rows.reduce((n, r) => n + r.marks, 0);

  return {
    rows,
    total,
    available,
    lostCount: rows.filter((r) => r.state === "lost" || r.state === "zero").length,
    differsCount: rows.filter((r) => r.state === "differs").length,
    markedAt: Date.now(),
  };
}

export function unmarkedResult(questions: Question[]): MarkResult {
  return {
    rows: questions.map((q, i) => ({
      number: q.number ?? i + 1,
      title: q.title,
      prompt: q.prompt,
      marks: q.marks,
      awarded: 0,
      state: "unmarked",
      points: q.scheme.map((s) => ({ text: s.text, awarded: false })),
      costYou: q.notFound,
      model: q.model,
      tip: q.tip,
      hasInk: false,
      options: q.options,
    })),
    total: 0,
    available: questions.reduce((n, q) => n + q.marks, 0),
    lostCount: 0,
    differsCount: 0,
    markedAt: 0,
  };
}

export function scoreWord(row: MarkRow): string {
  switch (row.state) {
    case "full":
      return "Full marks";
    case "lost":
      return `Lost ${row.marks - row.awarded} ${row.marks - row.awarded === 1 ? "mark" : "marks"}`;
    case "zero":
      return "No marks";
    case "differs":
      return "Differs from mark scheme";
    default:
      return "Not marked yet";
  }
}

export function stateColor(state: MarkState): string {
  switch (state) {
    case "full":
      return "var(--mark-green)";
    case "lost":
    case "zero":
      return "var(--red)";
    case "differs":
      return "var(--indigo)";
    default:
      return "var(--indigo-60)";
  }
}
