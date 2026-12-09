"use client";

import { drawText, INK } from "./hand";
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

  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (const stroke of strokes) {
    const pts = stroke.points ?? [];
    if (stroke.t) {
      drawText(ctx, stroke.t, pts[0]?.x ?? 0.08, pts[0]?.y ?? 0.08, width, height);
      continue;
    }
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

  return canvas.toDataURL("image/jpeg", 0.86);
}

/**
 * The page as an examiner would hold it: the real printed paper with the
 * student's writing on top. The base canvas comes from the PDF, so the marking
 * model sees the question and the answer together instead of ink on a blank sheet.
 */
export function pageToPng(base: HTMLCanvasElement | null, strokes: Stroke[], width = 1240): string | null {
  if (typeof document === "undefined") return null;
  const ratio = base && base.width > 0 ? base.height / base.width : 1.414;
  const height = Math.round(width * ratio);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  if (base && base.width > 0) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(base, 0, 0, width, height);
  }

  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const stroke of strokes) {
    const pts = stroke.points ?? [];
    if (!pts.length) continue;
    if (stroke.t) {
      drawText(ctx, stroke.t, pts[0].x, pts[0].y, width, height);
      continue;
    }
    if (pts.length === 1) {
      ctx.beginPath();
      ctx.arc(pts[0].x * width, pts[0].y * height, Math.max(1, (1.6 + (pts[0].p ?? 0.5) * 3.2) * (width / 720)) / 2, 0, Math.PI * 2);
      ctx.fillStyle = INK;
      ctx.fill();
      continue;
    }
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      ctx.lineWidth = (1.6 + ((a.p + b.p) / 2) * 3.2) * (width / 720);
      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }
  }
  // a JPEG keeps a full page under a megabyte, which every marking service
  // takes and which still reads as handwriting at this size
  return canvas.toDataURL("image/jpeg", 0.84);
}
