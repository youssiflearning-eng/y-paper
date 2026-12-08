"use client";

import { useEffect, useRef, useState } from "react";

type InViewResult<T extends Element> = {
  ref: React.RefObject<T | null>;
  inView: boolean;
};

/**
 * Fires once, the first time the element scrolls into view.
 * Used to trigger the signature animations (sweeps, pen draws, grinder).
 */
export function useInView<T extends Element>(
  options?: IntersectionObserverInit,
): InViewResult<T> {
  const ref = useRef<T | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setInView(true);
            observer.disconnect();
          }
        }
      },
      { threshold: 0.35, rootMargin: "0px 0px -6% 0px", ...options },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [options]);

  return { ref, inView };
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}
