"use client";

import { useState } from "react";
import type { MarkResult, MarkRow } from "@/lib/marking";
import { RailHeader, RailRow } from "./rail";

/** Fixed illustration for the landing page: the drawings in the reference. */
export const HERO_RESULT: MarkResult = {
  rows: [
    {
      number: 1,
      title: "Metal properties",
      prompt: "State two properties of metals",
      marks: 2,
      awarded: 2,
      state: "full",
      points: [
        { text: "Conducts electricity (or heat)", awarded: true },
        { text: "High melting point", awarded: true },
      ],
      costYou: "You named two separate properties, both on the scheme.",
      model: "Metals conduct electricity and have high melting points.",
      tip: "Two separate properties, not one property said twice.",
      hasInk: true,
    },
    {
      number: 2,
      title: "Making crystals",
      prompt: "How are copper sulfate crystals made?",
      marks: 3,
      awarded: 1,
      state: "lost",
      points: [
        { text: "Heats the solution", awarded: true },
        { text: "Stops heating when crystals begin to form: you heated until dry", awarded: false },
        { text: "Leaves it to cool, then filters and dries the crystals", awarded: false },
      ],
      costYou:
        "Heating until all the water has gone leaves powder, not crystals. You keep the first mark and lose the last two.",
      model:
        "Heat to evaporate some of the water, stop when crystals begin to form, leave to cool, filter, dry between filter paper",
      tip: "For crystals, say stop heating early and cool slowly.",
      hasInk: true,
    },
  ],
  total: 3,
  available: 5,
  lostCount: 1,
  differsCount: 0,
  markedAt: 0,
};

const GAS: MarkRow = {
  number: 3,
  title: "Mr of CaCO₃",
  prompt: "Calculate the Mr of CaCO₃ (Ca 40, C 12, O 16)",
  marks: 2,
  awarded: 0,
  state: "zero",
  points: [
    { text: "Adds the Ar values: 40 + 12 + 3 × 16", awarded: false },
    { text: "Answer 100", awarded: false },
  ],
  costYou: "No working or answer was found for this question on the page.",
  model: "40 + 12 + (3 × 16) = 100",
  tip: "Even a first step earns a mark. Write the sum of the Ar values.",
  hasInk: false,
};

const DIFFERS: MarkRow = {
  number: 4,
  title: "Gas from zinc",
  prompt: "Name the gas made by zinc and acid",
  marks: 1,
  awarded: 0,
  state: "differs",
  points: [{ text: "Hydrogen (the name)", awarded: false }],
  costYou: "",
  model: "Hydrogen",
  tip: "The question asks for the name, so write the word.",
  hasInk: true,
  yourAnswer: "H₂",
  schemeSays: "hydrogen (the name)",
  why: "H₂ is the formula of hydrogen, so it is the same gas. The question asks for the name and the mark scheme expects the word hydrogen. Your chemistry is correct.",
};

const MG: MarkRow = {
  number: 5,
  title: "Mg equation",
  prompt: "Balanced equation: Mg burning in oxygen",
  marks: 3,
  awarded: 3,
  state: "full",
  points: [
    { text: "Formula MgO", awarded: true },
    { text: "Correct formulae for magnesium and oxygen", awarded: true },
    { text: "Balances: 2Mg + O₂ → 2MgO", awarded: true },
  ],
  costYou: "Every mark point, including the balance.",
  model: "2Mg + O₂ → 2MgO",
  tip: "Balance first, then check every symbol is right.",
  hasInk: true,
};

export const FULL_RESULT: MarkResult = {
  rows: [...HERO_RESULT.rows, GAS, DIFFERS, MG],
  total: 6,
  available: 11,
  lostCount: 3,
  differsCount: 1,
  markedAt: 0,
};

export const UNMARKED_RESULT: MarkResult = {
  rows: [1, 2, 3, 4, 5].map((n) => ({
    number: n,
    title: ["Metal properties", "Making crystals", "Mr of CaCO₃", "Gas from zinc", "Mg equation"][n - 1],
    prompt: "",
    marks: [2, 3, 2, 1, 3][n - 1],
    awarded: 0,
    state: "unmarked" as const,
    points: [],
    costYou: "",
    model: "",
    tip: "",
    hasInk: false,
  })),
  total: 0,
  available: 11,
  lostCount: 0,
  differsCount: 0,
  markedAt: 0,
};

export type PaperQuestion = {
  prompt: string;
  text: string;
  marks: number;
  lines: string[];
};

const DEFAULT_QUESTIONS: PaperQuestion[] = [
  {
    prompt: "Question 1 (2 marks)",
    text: "State two properties of metals",
    marks: 2,
    lines: ["conduct electricity", "high melting point"],
  },
  {
    prompt: "Question 2 (3 marks)",
    text: "How are copper sulfate crystals made?",
    marks: 3,
    lines: ["heat it, then cool", "filter and dry"],
  },
];

/** The student's page: printed questions, handwriting in the student's ink. */
export function SamplePaper({
  variant = "answered",
  compact,
  questions,
  className,
}: {
  variant?: "answered" | "blank";
  compact?: boolean;
  questions?: PaperQuestion[];
  className?: string;
}) {
  const items = questions ?? DEFAULT_QUESTIONS;
  return (
    <div className={`sample-paper ${compact ? "sample-paper--compact" : ""} ${className ?? ""}`}>
      <div className="sample-paper__sheet">
        {items.map((q, qi) => (
          <div className="sample-q" key={`${q.prompt}-${qi}`}>
            <p className="sample-q__prompt">{q.prompt}</p>
            <p className="sample-q__text">{q.text}</p>
            <div className="sample-q__answer">
              {variant === "answered" &&
                q.lines.map((line, li) => (
                  <span
                    key={line}
                    className="sample-ink hand"
                    style={{
                      ["--i" as string]: qi * 2 + li,
                      ["--write-delay" as string]: `${qi * 120 + li * 180}ms`,
                    }}
                  >
                    {line}
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SampleRail({
  result = HERO_RESULT,
  openNumber = 2,
  interactive = false,
  className,
}: {
  result?: MarkResult;
  openNumber?: number | null;
  interactive?: boolean;
  className?: string;
}) {
  const [extra, setExtra] = useState<number[]>([]);
  const isOpen = (n: number) => n === openNumber || extra.includes(n);

  return (
    <div className={`sample-rail ${className ?? ""}`}>
      <RailHeader result={result} />
      <div className="sample-rail__rows">
        {result.rows.map((row) => (
          <RailRow
            key={row.number}
            row={row}
            open={isOpen(row.number)}
            interactive={interactive}
            onToggle={() =>
              setExtra((prev) => (prev.includes(row.number) ? prev.filter((n) => n !== row.number) : [...prev, row.number]))
            }
          />
        ))}
      </div>
    </div>
  );
}
