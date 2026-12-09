"use client";

import type { Stroke } from "./store";

/**
 * Draws the student's strokes onto a plain white page, so a marking model sees
 * the writing the way an examiner would: the marks, the crossings out, the gaps.
 * Coordinates are stored normalised, so the page can be rendered at any size.
 */
export function strokesToPng(strokes: Stroke[], width = 1024, height = 1448): string | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = "#170c79";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const stroke of strokes) {
    const pts = stroke.points ?? [];
    if (pts.length < 2) continue;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const pressure = (a.p + b.p) / 2;
      ctx.lineWidth = (1.6 + pressure * 3.2) * (width / 720);
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }
  }

  return canvas.toDataURL("image/png");
}
