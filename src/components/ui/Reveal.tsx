"use client";

import { useEffect, useRef, type HTMLAttributes } from "react";

type RevealProps = HTMLAttributes<HTMLDivElement> & {
  delay?: number;
};

/** Scroll-triggered entrance that leaves content visible if observation is unavailable. */
export function Reveal({ delay = 0, className = "", style, ...props }: RevealProps) {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = element.current;
    if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    document.documentElement.classList.add("has-scroll-reveal");

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        node.dataset.revealed = "true";
        observer.unobserve(node);
      }
    }, { threshold: 0.14, rootMargin: "0px 0px -36px 0px" });

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return <div ref={element} className={`scroll-reveal ${className}`} style={{ ...style, "--reveal-delay": `${delay}ms` } as React.CSSProperties} {...props} />;
}
