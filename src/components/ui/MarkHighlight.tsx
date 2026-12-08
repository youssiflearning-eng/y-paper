"use client";

import type { ReactNode } from "react";
import { useInView } from "./useInView";

/**
 * Highlighter sweep: the marked words get a marker highlight that
 * sweeps left to right once, when scrolled into view.
 */
export function MarkHighlight({ children }: { children: ReactNode }) {
  const { ref, inView } = useInView<HTMLSpanElement>({ threshold: 0.6 });

  return (
    <span ref={ref} className={`sweep${inView ? " is-swept" : ""}`}>
      {children}
    </span>
  );
}
