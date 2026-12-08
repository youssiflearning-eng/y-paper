"use client";

import { useInView } from "./useInView";

type Variant = "tick" | "circle" | "underline" | "arrow" | "arrowLeft";

const PATHS: Record<Variant, string[]> = {
  // Correct-answer tick.
  tick: ["M3 13 L10 20 L23 4"],
  // Hand-drawn loop, for circling numbers.
  circle: [
    "M35 8 C 27 3, 12 4, 7 14 C 2 25, 11 39, 24 40 C 37 41, 46 31, 42 21 C 39 13, 31 8, 23 8 C 19 8, 15 9, 12 12",
  ],
  // Marker underline / logo swoosh.
  underline: ["M3 9 C 16 3, 38 3, 61 8"],
  // Note arrow pointing up-right (towards the preview).
  arrow: ["M5 45 C 15 33, 28 19, 51 11", "M51 11 L39 9", "M51 11 L48 23"],
  // Note arrow pointing left (towards the board).
  arrowLeft: [
    "M55 45 C 45 33, 32 19, 9 11",
    "M9 11 L21 9",
    "M9 11 L12 23",
  ],
};

const VIEWBOX: Record<Variant, string> = {
  tick: "0 0 26 24",
  circle: "0 0 48 48",
  underline: "0 0 64 12",
  arrow: "0 0 56 50",
  arrowLeft: "0 0 60 50",
};

const WIDTHS: Record<Variant, number> = {
  tick: 2.6,
  circle: 2,
  underline: 2.2,
  arrow: 2.2,
  arrowLeft: 2.2,
};

type PenMarkProps = {
  variant: Variant;
  className?: string;
  stroke?: string;
  /** Draw once when scrolled into view (default true). */
  drawOnView?: boolean;
  label?: string;
};

/**
 * Pen marks: SVG paths that draw themselves with stroke-dashoffset.
 * Decorative by default; pass `label` to expose it to assistive tech.
 */
export function PenMark({
  variant,
  className,
  stroke = "#5d022a",
  drawOnView = true,
  label,
}: PenMarkProps) {
  const { ref, inView } = useInView<SVGSVGElement>({ threshold: 0.5 });
  const drawn = !drawOnView || inView;

  return (
    <svg
      ref={ref}
      viewBox={VIEWBOX[variant]}
      className={`pen${drawn ? " is-drawn" : ""} ${className ?? ""}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
    >
      {PATHS[variant].map((d, i) => (
        <path
          key={i}
          d={d}
          pathLength={100}
          stroke={stroke}
          strokeWidth={WIDTHS[variant]}
        />
      ))}
    </svg>
  );
}
