"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * Liquid glass, built as the reference specifies: a baked rounded-rectangle
 * displacement map (red and green carry the direction the rim pushes), applied
 * as an SVG filter with three channel passes at slightly different scales
 * (0.72, 1.0, 1.28) recombined, so the rim separates into a faint pink and
 * cyan fringe. A 2px rim layer carries the specular highlight.
 *
 * The glass brings its own decorative backdrop (mint, an indigo circle, bars),
 * because the layout rule is that nothing important may sit behind glass.
 * With reduced transparency, or without a map, it falls back to the solid
 * face and the same rim and shadow.
 */

type MintBackdropProps = {
  circle?: { x: number; y: number; size: number };
  bars?: boolean;
  tint?: "mint" | "indigo-soft";
};

export function MintBackdrop({ circle = { x: -18, y: -26, size: 84 }, bars = true, tint = "mint" }: MintBackdropProps) {
  return (
    <div className={`glass-bg ${tint === "indigo-soft" ? "glass-bg--deep" : ""}`} aria-hidden>
      <span
        className="glass-bg__circle"
        style={{ left: circle.x, top: circle.y, width: circle.size, height: circle.size }}
      />
      {bars && (
        <>
          <span className="glass-bg__bar" style={{ left: "62%", top: "-10%", height: "58%", width: 18 }} />
          <span className="glass-bg__bar" style={{ left: "78%", top: "36%", height: "76%", width: 26 }} />
          <span className="glass-bg__stripe" />
        </>
      )}
    </div>
  );
}

function roundedRectSdf(x: number, y: number, w: number, h: number, r: number) {
  const dx = Math.abs(x - w / 2) - (w / 2 - r);
  const dy = Math.abs(y - h / 2) - (h / 2 - r);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return outside + Math.min(Math.max(dx, dy), 0) - r;
}

function buildMap(width: number, height: number, radius: number, bend: number): string | null {
  if (typeof document === "undefined") return null;
  const scale = 0.5;
  const w = Math.max(12, Math.round(width * scale));
  const h = Math.max(12, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const data = ctx.createImageData(w, h);
  const r = Math.max(2, radius * scale);
  const b = Math.max(4, bend * scale);
  const e = 1.25;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = roundedRectSdf(x, y, w, h, r);
      // strength: 1 at the rim, 0 once inside by `b`
      const strength = Math.max(0, Math.min(1, 1 + d / b));
      let nx = roundedRectSdf(x + e, y, w, h, r) - roundedRectSdf(x - e, y, w, h, r);
      let ny = roundedRectSdf(x, y + e, w, h, r) - roundedRectSdf(x, y - e, w, h, r);
      const len = Math.hypot(nx, ny) || 1;
      nx /= len;
      ny /= len;
      const i = (y * w + x) * 4;
      data.data[i] = Math.round(128 + nx * strength * 126);
      data.data[i + 1] = Math.round(128 + ny * strength * 126);
      data.data[i + 2] = Math.round(128 + strength * 126);
      data.data[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);
  return canvas.toDataURL("image/png");
}

type GlassProps = {
  children: ReactNode;
  tone?: "light" | "indigo";
  className?: string;
  style?: CSSProperties;
  radius?: number;
  bend?: number;
  backdrop?: ReactNode;
  pressed?: boolean;
};

export function Glass({
  children,
  tone = "light",
  className,
  style,
  radius = 12,
  bend = 26,
  backdrop,
  pressed,
}: GlassProps) {
  const id = useId().replace(/[:]/g, "");
  const ref = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    const make = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const url = buildMap(rect.width, rect.height, radius, bend);
      if (url) setMap({ url, w: rect.width, h: rect.height });
    };
    make();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(make);
    ro.observe(el);
    return () => ro.disconnect();
  }, [radius, bend, reduce]);

  const filterId = `glass-${id}`;
  const scale = (bend * (pressed ? 1.35 : 1)) / 26;
  const activeMap = map && !reduce ? map : null;

  return (
    <div
      ref={ref}
      className={`glass ${tone === "indigo" ? "glass--indigo" : ""} ${pressed ? "glass--pressed" : ""} ${className ?? ""}`}
      style={{ borderRadius: radius, ...style }}
    >
      <div className="glass__backdrop">{backdrop ?? <MintBackdrop />}</div>
      <div
        className="glass__refract"
        style={activeMap ? { filter: `url(#${filterId})` } : { opacity: 0 }}
        aria-hidden
      >
        {backdrop ?? <MintBackdrop />}
      </div>
      <div className="glass__tint" aria-hidden />
      <div className="glass__rim" aria-hidden />
      <div className="glass__content">{children}</div>
      {activeMap && (
        <svg width="0" height="0" aria-hidden className="glass__defs" style={{ position: "absolute" }}>
          <defs>
            <filter
              id={filterId}
              filterUnits="userSpaceOnUse"
              x={-activeMap.w * 0.2}
              y={-activeMap.h * 0.2}
              width={activeMap.w * 1.4}
              height={activeMap.h * 1.4}
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={activeMap.url}
                x="0"
                y="0"
                width={activeMap.w}
                height={activeMap.h}
                preserveAspectRatio="none"
                result="map"
              />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={16 * scale} xChannelSelector="R" yChannelSelector="G" result="dR" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={22 * scale} xChannelSelector="R" yChannelSelector="G" result="dG" />
              <feDisplacementMap in="SourceGraphic" in2="map" scale={28 * scale} xChannelSelector="R" yChannelSelector="G" result="dB" />
              <feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chR" />
              <feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="chG" />
              <feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="chB" />
              <feBlend in="chR" in2="chG" mode="screen" result="rg" />
              <feBlend in="rg" in2="chB" mode="screen" result="rgb" />
              <feGaussianBlur in="rgb" stdDeviation="0.4" />
            </filter>
          </defs>
        </svg>
      )}
    </div>
  );
}

/** Rim and shadow only: a surface in its own white band, with nothing behind it. */
export function RimSurface({
  children,
  className,
  style,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div className={`rim-surface ${className ?? ""}`} style={style}>
      {children}
    </div>
  );
}
