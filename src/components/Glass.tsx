"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";

/**
 * Liquid glass, built the way the reference specifies.
 *
 * A rounded-rectangle lens map is baked once per element size. Red and green
 * carry the direction the rim pushes, so the map bends what is really behind
 * the element through `backdrop-filter: url(#…)`. Three passes over that map at
 * 0.72, 1.0 and 1.28 times the base scale are split back into a red, a green
 * and a blue image and recombined, which is the dispersion: a dark edge splits
 * into a thin pink and cyan fringe at the rim. A two-pixel ring, brightest on
 * the top left, is the specular highlight.
 *
 * It only ever sits over a decorative mint block that nobody has to read. Over
 * white it degrades to the rim and the shadow, which is a different surface.
 */

type GlassProps = {
  children?: ReactNode;
  tone?: "light" | "indigo";
  radius?: number;
  /** how far the rim bends the backdrop, in pixels, at rest */
  bend?: number;
  engaged?: boolean;
  className?: string;
  style?: CSSProperties;
  as?: "div" | "span";
  label?: string;
};

function roundedRectSdf(x: number, y: number, w: number, h: number, r: number) {
  const dx = Math.abs(x - w / 2) - (w / 2 - r);
  const dy = Math.abs(y - h / 2) - (h / 2 - r);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return outside + Math.min(Math.max(dx, dy), 0) - r;
}

/** Bakes the lens: a small PNG where red and green say which way the rim pushes. */
function buildLens(width: number, height: number, radius: number, bezel: number): string | null {
  if (typeof document === "undefined") return null;
  const scale = 0.5;
  const w = Math.max(16, Math.round(width * scale));
  const h = Math.max(16, Math.round(height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const r = Math.max(2, Math.min(radius * scale, Math.min(w, h) / 2));
  const b = Math.max(3, Math.min(bezel * scale, Math.min(w, h) * 0.5));
  const e = 1;
  const data = ctx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = roundedRectSdf(x + 0.5, y + 0.5, w, h, r);
      // 1 at the rim, 0 once we are `b` inside the glass
      const t = Math.max(0, Math.min(1, 1 + d / b));
      // ease so the bend is strongest in the outer third and flat in the middle
      const strength = t * t * (3 - 2 * t);

      const nx = roundedRectSdf(x + 0.5 + e, y + 0.5, w, h, r) - roundedRectSdf(x + 0.5 - e, y + 0.5, w, h, r);
      const ny = roundedRectSdf(x + 0.5, y + 0.5 + e, w, h, r) - roundedRectSdf(x + 0.5, y + 0.5 - e, w, h, r);
      const len = Math.hypot(nx, ny) || 1;

      const i = (y * w + x) * 4;
      data.data[i] = Math.round(128 - (nx / len) * strength * 126);
      data.data[i + 1] = Math.round(128 - (ny / len) * strength * 126);
      data.data[i + 2] = Math.round(128 + strength * 126);
      data.data[i + 3] = 255;
    }
  }
  ctx.putImageData(data, 0, 0);

  // soften the map so the bend rolls instead of stepping
  const out = document.createElement("canvas");
  out.width = w;
  out.height = h;
  const octx = out.getContext("2d");
  if (!octx) return canvas.toDataURL("image/png");
  octx.filter = "blur(1.6px)";
  octx.drawImage(canvas, 0, 0);
  return out.toDataURL("image/png");
}

export function Glass({
  children,
  tone = "light",
  radius = 14,
  bend = 26,
  engaged = false,
  className,
  style,
  as = "div",
  label,
}: GlassProps) {
  const raw = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const filterId = `lens${raw}`;
  const ref = useRef<HTMLElement | null>(null);
  const [map, setMap] = useState<{ url: string; w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const bake = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      const bezel = Math.max(10, Math.min(bend, rect.height / 2));
      const url = buildLens(rect.width, rect.height, radius, bezel);
      if (url) setMap({ url, w: rect.width, h: rect.height });
    };

    bake();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(bake);
    ro.observe(el);
    return () => ro.disconnect();
  }, [radius, bend]);

  const Tag = as as "div";
  const depth = map ? Math.max(8, Math.round(bend * (engaged ? 1.35 : 1))) : 0;
  // the real thing: the lens map is pushed through backdrop-filter, so what is
  // behind the glass is bent, and the three colour passes split the rim
  const lens = map
    ? {
        WebkitBackdropFilter: `url(#${filterId}) blur(5px) saturate(1.45) brightness(1.03)`,
        backdropFilter: `url(#${filterId}) blur(5px) saturate(1.45) brightness(1.03)`,
      }
    : {};

  return (
    <Tag
      ref={ref as React.RefObject<HTMLDivElement>}
      className={`glass ${tone === "indigo" ? "glass--indigo" : ""} ${engaged ? "is-engaged" : ""} ${className ?? ""}`.trim()}
      style={{ borderRadius: radius, ...lens, ...style }}
      aria-label={label}
    >
      {map && (
        <svg width="0" height="0" aria-hidden focusable="false" className="glass__defs">
          <defs>
            <filter
              id={filterId}
              filterUnits="userSpaceOnUse"
              x="0"
              y="0"
              width={map.w}
              height={map.h}
              colorInterpolationFilters="sRGB"
            >
              <feImage
                href={map.url}
                x="0"
                y="0"
                width={map.w}
                height={map.h}
                preserveAspectRatio="none"
                result="lens"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lens"
                scale={depth * 0.72}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispR"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lens"
                scale={depth}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispG"
              />
              <feDisplacementMap
                in="SourceGraphic"
                in2="lens"
                scale={depth * 1.28}
                xChannelSelector="R"
                yChannelSelector="G"
                result="dispB"
              />
              <feColorMatrix
                in="dispR"
                type="matrix"
                values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="chR"
              />
              <feColorMatrix
                in="dispG"
                type="matrix"
                values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
                result="chG"
              />
              <feColorMatrix
                in="dispB"
                type="matrix"
                values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
                result="chB"
              />
              <feBlend in="chR" in2="chG" mode="screen" result="mixRG" />
              <feBlend in="mixRG" in2="chB" mode="screen" />
            </filter>
          </defs>
        </svg>
      )}

      <span className="glass__face" aria-hidden />
      <span className="glass__prism" aria-hidden />
      <span className="glass__rim" aria-hidden />
      <div className="glass__content">{children}</div>
    </Tag>
  );
}

/** A mint block with shapes in it. The only thing glass is allowed to refract. */
export function MintStage({
  children,
  className,
  circle = { x: -6, y: -8, size: 78 },
  striped = true,
  flat = false,
}: {
  children?: ReactNode;
  className?: string;
  circle?: { x: number; y: number; size: number } | null;
  striped?: boolean;
  flat?: boolean;
}) {
  return (
    <div className={`mint-stage ${flat ? "mint-stage--flat" : ""} ${className ?? ""}`.trim()}>
      <span className="mint-stage__field" aria-hidden />
      {circle && (
        <span
          className="mint-stage__circle"
          style={{ left: circle.x, top: circle.y, width: circle.size, height: circle.size }}
          aria-hidden
        />
      )}
      {striped && (
        <>
          <span className="mint-stage__bar" style={{ left: "58%", top: "-12%", width: 12, height: "46%" }} aria-hidden />
          <span className="mint-stage__bar" style={{ left: "74%", top: "-12%", width: 12, height: "124%" }} aria-hidden />
          <span className="mint-stage__bar" style={{ left: "90%", top: "-12%", width: 12, height: "124%" }} aria-hidden />
        </>
      )}
      <span className="mint-stage__stripe" aria-hidden />
      <div className="mint-stage__content">{children}</div>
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
    <div className={`rim-surface ${className ?? ""}`.trim()} style={style}>
      {children}
    </div>
  );
}
