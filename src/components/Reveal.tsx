"use client";

import { useEffect, useRef, useState } from "react";

export function useInView<T extends HTMLElement>(options?: { threshold?: number; once?: boolean }) {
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
            if (options?.once !== false) observer.disconnect();
          } else if (options?.once === false) {
            setInView(false);
          }
        }
      },
      { threshold: options?.threshold ?? 0.2, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [options?.once, options?.threshold]);

  return [ref, inView] as const;
}

type RevealProps = {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "article" | "span" | "header" | "footer";
  fadeOnly?: boolean;
  style?: React.CSSProperties;
  threshold?: number;
};

export function Reveal({ children, delay = 0, className, as = "div", fadeOnly, style, threshold }: RevealProps) {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold });
  const Tag = as as "div";
  return (
    <Tag
      ref={ref}
      className={`reveal ${fadeOnly ? "reveal-fade" : ""} ${inView ? "is-in" : ""} ${className ?? ""}`}
      style={{ ["--delay" as string]: `${delay}ms`, ...style }}
    >
      {children}
    </Tag>
  );
}
