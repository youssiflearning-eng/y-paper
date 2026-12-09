"use client";

import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { glassTokens, type GlassTier, type GlassVariant } from "./tokens";

type MapSources = { displacement: string; specular: string; scale: number };
type GlassStyle = CSSProperties & {
  "--glass-radius": string;
  "--glass-bezel": string;
  "--glass-dispersion": string;
  "--glass-specular": string;
  "--glass-pointer-x": string;
  "--glass-pointer-y": string;
  "--glass-specular-map": string;
  "--glass-filter": string;
  "--glass-tint": string;
};

type LiquidGlassProps = {
  children: ReactNode;
  className?: string;
  radius?: number;
  bezel?: number;
  ior?: number;
  thickness?: number;
  dispersion?: number;
  specular?: number;
  tint?: string;
  interactive?: boolean;
  variant?: GlassVariant;
  tier?: GlassTier;
  label?: string;
  style?: CSSProperties;
};

type CachedMaps = MapSources;
const mapCache = new Map<string, CachedMaps>();
const MAX_CACHED_MAPS = 24;

function roundedRectSdf(x: number, y: number, width: number, height: number, radius: number) {
  const px = x - width / 2;
  const py = y - height / 2;
  const halfWidth = width / 2 - radius;
  const halfHeight = height / 2 - radius;
  const qx = Math.abs(px) - halfWidth;
  const qy = Math.abs(py) - halfHeight;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - radius;
}

function encodeMap(width: number, height: number, radius: number, bezel: number, ior: number, thickness: number, dispersion: number, specular: number) {
  const cacheKey = [width, height, radius, bezel, ior, thickness, dispersion, specular].map((part) => Math.round(part * 100) / 100).join(":");
  const cached = mapCache.get(cacheKey);
  if (cached) return cached;

  const maxDisp = Math.max(2, Math.min(5.5, thickness * 0.45));
  const dpr = Math.min(2, window.devicePixelRatio || 1, 768 / Math.max(width, height));
  const mapWidth = Math.max(2, Math.round(width * dpr));
  const mapHeight = Math.max(2, Math.round(height * dpr));
  const effectiveRadius = Math.min(radius * dpr, mapWidth / 2, mapHeight / 2);
  const effectiveBezel = Math.max(1, bezel * dpr);
  const effectiveThickness = thickness * dpr;
  const effectiveMaxDisp = maxDisp * dpr;
  const mapCanvas = document.createElement("canvas");
  mapCanvas.width = mapWidth;
  mapCanvas.height = mapHeight;
  const mapContext = mapCanvas.getContext("2d", { willReadFrequently: true });
  if (!mapContext) return null;

  const image = mapContext.createImageData(mapWidth, mapHeight);
  const specularCanvas = document.createElement("canvas");
  specularCanvas.width = mapWidth;
  specularCanvas.height = mapHeight;
  const specularContext = specularCanvas.getContext("2d", { willReadFrequently: true });
  if (!specularContext) return null;
  const highlight = specularContext.createImageData(mapWidth, mapHeight);
  const lightX = -0.62;
  const lightY = -0.78;
  const lightLength = Math.hypot(lightX, lightY);
  const lx = lightX / lightLength;
  const ly = lightY / lightLength;
  const edgeFade = Math.max(1, effectiveBezel * 0.1);

  for (let y = 0; y < mapHeight; y += 1) {
    for (let x = 0; x < mapWidth; x += 1) {
      const signedDistance = roundedRectSdf(x + 0.5, y + 0.5, mapWidth, mapHeight, effectiveRadius);
      const insideDepth = -signedDistance;
      const index = (y * mapWidth + x) * 4;
      let dx = 0;
      let dy = 0;
      let shine = 0;
      if (insideDepth >= 0 && insideDepth < effectiveBezel) {
        const nx = roundedRectSdf(x + 1.5, y + 0.5, mapWidth, mapHeight, effectiveRadius) - roundedRectSdf(x - 0.5, y + 0.5, mapWidth, mapHeight, effectiveRadius);
        const ny = roundedRectSdf(x + 0.5, y + 1.5, mapWidth, mapHeight, effectiveRadius) - roundedRectSdf(x + 0.5, y - 0.5, mapWidth, mapHeight, effectiveRadius);
        const normalLength = Math.hypot(nx, ny) || 1;
        const outwardX = nx / normalLength;
        const outwardY = ny / normalLength;
        const t = Math.min(0.999, Math.max(0, insideDepth / effectiveBezel));
        const profileBase = Math.max(0.0001, 1 - Math.pow(1 - t, 4));
        const h = Math.pow(profileBase, 0.25);
        const profileSlope = Math.pow(1 - t, 3) / Math.max(0.0001, Math.pow(h, 3));
        const surfaceSlope = profileSlope * effectiveThickness / effectiveBezel;

        // Snell: a vertical incident ray meets the beveled surface, bends toward its normal,
        // then travels through the specified glass thickness. SVG's sample direction is
        // inverted here so the visible rim pulls straight backdrop lines inward.
        const normalLength3d = Math.hypot(surfaceSlope, 1);
        const normalZ = 1 / normalLength3d;
        const normalXY = surfaceSlope / normalLength3d;
        const cosIncident = normalZ;
        const sinIncidentSquared = Math.max(0, 1 - cosIncident * cosIncident);
        const eta = 1 / Math.max(1.01, ior);
        const sinTransmittedSquared = eta * eta * sinIncidentSquared;
        const cosTransmitted = Math.sqrt(Math.max(0, 1 - sinTransmittedSquared));
        const transmittedX = (cosTransmitted - eta * cosIncident) * normalXY * outwardX;
        const transmittedY = (cosTransmitted - eta * cosIncident) * normalXY * outwardY;
        const transmittedZ = eta * sinIncidentSquared + cosTransmitted * normalZ;
        const rayScale = effectiveThickness / Math.max(0.12, transmittedZ);
        const edgeStrength = Math.min(1, Math.max(0, (effectiveBezel - insideDepth) / edgeFade));
        dx = -transmittedX * rayScale * edgeStrength;
        dy = -transmittedY * rayScale * edgeStrength;

        const aligned = Math.max(0, outwardX * lx + outwardY * ly);
        const opposing = Math.max(0, -(outwardX * lx + outwardY * ly));
        const primaryLobe = Math.pow(aligned, 8);
        const oppositeLobe = 0.18 * Math.pow(opposing, 12);
        const rimProfile = Math.sin(Math.PI * t);
        shine = Math.min(1, (primaryLobe + oppositeLobe) * rimProfile * (0.42 + 0.58 * specular));
      }
      const red = Math.max(0, Math.min(255, 128 + (dx / Math.max(0.001, effectiveMaxDisp)) * 127));
      const green = Math.max(0, Math.min(255, 128 + (dy / Math.max(0.001, effectiveMaxDisp)) * 127));
      image.data[index] = red;
      image.data[index + 1] = green;
      image.data[index + 2] = 128;
      image.data[index + 3] = 255;
      highlight.data[index] = 255;
      highlight.data[index + 1] = 255;
      highlight.data[index + 2] = 255;
      highlight.data[index + 3] = Math.round(shine * 255);
    }
  }
  mapContext.putImageData(image, 0, 0);
  specularContext.putImageData(highlight, 0, 0);
  const result = {
    displacement: mapCanvas.toDataURL("image/png"),
    specular: specularCanvas.toDataURL("image/png"),
    scale: maxDisp * 2,
  };
  mapCache.set(cacheKey, result);
  if (mapCache.size > MAX_CACHED_MAPS) mapCache.delete(mapCache.keys().next().value as string);
  return result;
}

function isChromiumEngine() {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { userAgentData?: { brands?: Array<{ brand: string }> } };
  // Chrome on iOS is WebKit even if a browser brand claims to be Chromium.
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return false;
  const brands = nav.userAgentData?.brands?.map((entry) => entry.brand.toLowerCase()).join(" ") ?? "";
  if (brands) return /chrom(e|ium)|microsoft edge|opera/.test(brands);
  const ua = navigator.userAgent;
  // CriOS is intentionally excluded: it is Chrome's iOS brand, but the engine is WebKit.
  return !/iPhone|iPad|iPod/i.test(ua) && /Chrome|Chromium|Edg\/|OPR\//.test(ua);
}

export function LiquidGlass({
  children,
  className = "",
  radius = glassTokens.radius.card,
  bezel = glassTokens.optics.defaultBezel,
  ior = glassTokens.optics.defaultIor,
  thickness = glassTokens.optics.defaultThickness,
  dispersion = glassTokens.optics.defaultDispersion,
  specular = glassTokens.optics.defaultSpecular,
  tint = "rgba(255,255,255,.07)",
  interactive = true,
  variant = "card",
  tier,
  label,
  style: customStyle,
}: LiquidGlassProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const reactId = useId().replace(/:/g, "");
  const filterId = `liquid-glass-${reactId}`;
  const [sources, setSources] = useState<MapSources | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [detectedTier, setDetectedTier] = useState<GlassTier>("B");
  const [forceSolid, setForceSolid] = useState(false);
  const actualTier = forceSolid ? "C" : tier === "A" && detectedTier !== "A" ? "B" : tier ?? detectedTier;

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const transparencyPreference = window.matchMedia("(prefers-reduced-transparency: reduce)");
    const updateTier = () => {
      const reduced = motionPreference.matches || transparencyPreference.matches;
      setForceSolid(reduced);
      if (!reduced) setDetectedTier(isChromiumEngine() ? "A" : "B");
    };
    updateTier();
    motionPreference.addEventListener("change", updateTier);
    transparencyPreference.addEventListener("change", updateTier);
    return () => {
      motionPreference.removeEventListener("change", updateTier);
      transparencyPreference.removeEventListener("change", updateTier);
    };
  }, []);

  useEffect(() => {
    const node = elementRef.current;
    if (!node || actualTier !== "A") {
      setSources(null);
      setIsVisible(false);
      return;
    }
    let debounce: number | undefined;
    let visible = false;
    const refreshMap = () => {
      if (!visible) return;
      const bounds = node.getBoundingClientRect();
      if (bounds.width < 2 || bounds.height < 2) return;
      const shapeRadius = variant === "circle" || variant === "lens" ? Math.min(bounds.width, bounds.height) / 2 : variant === "pill" ? bounds.height / 2 : radius;
      const maps = encodeMap(bounds.width, bounds.height, shapeRadius, bezel, ior, thickness, dispersion, specular);
      if (maps) setSources(maps);
    };
    const resizeObserver = new ResizeObserver(() => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(refreshMap, 80);
    });
    resizeObserver.observe(node);
    const visibilityObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      setIsVisible(visible);
      if (visible) refreshMap();
      else setSources(null);
    }, { rootMargin: "100px" });
    visibilityObserver.observe(node);
    return () => {
      resizeObserver.disconnect();
      visibilityObserver.disconnect();
      window.clearTimeout(debounce);
    };
  }, [actualTier, bezel, dispersion, ior, radius, specular, thickness, variant]);

  function trackPointer(event: PointerEvent<HTMLDivElement>) {
    if (!interactive) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100));
    const y = Math.max(0, Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100));
    event.currentTarget.style.setProperty("--glass-pointer-x", `${x}%`);
    event.currentTarget.style.setProperty("--glass-pointer-y", `${y}%`);
  }

  const style: GlassStyle = {
    "--glass-radius": `${radius}px`,
    "--glass-bezel": `${bezel}px`,
    "--glass-dispersion": String(Math.max(0, Math.min(1, dispersion))),
    "--glass-specular": String(Math.max(0, Math.min(1, specular))),
    "--glass-pointer-x": "35%",
    "--glass-pointer-y": "15%",
    "--glass-specular-map": sources ? `url("${sources.specular}")` : "none",
    "--glass-filter": actualTier === "A" && sources ? `url(#${filterId})` : "blur(4px)",
    "--glass-tint": tint,
    borderRadius: variant === "pill" ? "999px" : variant === "circle" || variant === "lens" ? "50%" : `${radius}px`,
    boxShadow: glassTokens.shadow.ambient,
  };
  const channelSpread = Math.min(0.12, Math.max(0, dispersion) * glassTokens.optics.maxDispersion);

  return (
    <>
      {actualTier === "A" && sources ? <svg className="liquid-glass-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id={filterId} x="-12%" y="-12%" width="124%" height="124%" colorInterpolationFilters="sRGB">
            <feImage href={sources.displacement} x="0" y="0" width="100%" height="100%" preserveAspectRatio="none" result="displacement-map" />
            <feDisplacementMap in="SourceGraphic" in2="displacement-map" scale={sources.scale * (1 + channelSpread)} xChannelSelector="R" yChannelSelector="G" result="red-bend" />
            {dispersion > 0 ? <feDisplacementMap in="SourceGraphic" in2="displacement-map" scale={sources.scale} xChannelSelector="R" yChannelSelector="G" result="green-bend" /> : null}
            <feDisplacementMap in="SourceGraphic" in2="displacement-map" scale={sources.scale * (1 - channelSpread)} xChannelSelector="R" yChannelSelector="G" result="blue-bend" />
            <feColorMatrix in="red-bend" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="red-only" />
            {dispersion > 0 ? <feColorMatrix in="green-bend" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="green-only" /> : null}
            <feColorMatrix in="blue-bend" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="blue-only" />
            {dispersion > 0 ? <feBlend in="red-only" in2="green-only" mode="screen" result="red-green" /> : null}
            <feBlend in={dispersion > 0 ? "red-green" : "red-only"} in2="blue-only" mode="screen" />
          </filter>
        </defs>
      </svg> : null}
      <div
        ref={elementRef}
        className={`liquid-glass liquid-glass--${variant} ${className}`.trim()}
        data-tier={actualTier}
        data-glass-visible={isVisible ? "true" : "false"}
        data-interactive={interactive ? "true" : "false"}
        data-pressed="false"
        role={label ? "group" : undefined}
        aria-label={label}
        style={{ ...style, ...customStyle }}
        onPointerMove={trackPointer}
        onPointerDown={(event) => {
          if (!interactive) return;
          trackPointer(event);
          event.currentTarget.dataset.pressed = "true";
        }}
        onPointerUp={(event) => { event.currentTarget.dataset.pressed = "false"; }}
        onPointerCancel={(event) => { event.currentTarget.dataset.pressed = "false"; }}
        onPointerLeave={(event) => { event.currentTarget.dataset.pressed = "false"; }}
      >
        <span className="liquid-glass-specular" aria-hidden="true" />
        <span className="liquid-glass-content">{children}</span>
      </div>
    </>
  );
}
