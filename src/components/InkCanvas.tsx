"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { drawText, INK, loadHand } from "@/lib/hand";
import type { Stroke } from "@/lib/store";

function paint(ctx: CanvasRenderingContext2D, stroke: Stroke, size: { w: number; h: number }) {
  const pts = stroke.points;
  if (!pts.length) return;

  // a typed answer: one note, drawn in the same hand as the pen
  if (stroke.t) {
    drawText(ctx, stroke.t, pts[0].x, pts[0].y, size.w, size.h);
    return;
  }

  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const width = Math.max(1, stroke.w * size.w);

  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x * size.w, pts[0].y * size.h, width / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(pts[0].x * size.w, pts[0].y * size.h);
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const mx = ((a.x + b.x) / 2) * size.w;
    const my = ((a.y + b.y) / 2) * size.h;
    ctx.quadraticCurveTo(a.x * size.w, a.y * size.h, mx, my);
  }
  const last = pts[pts.length - 1];
  ctx.lineTo(last.x * size.w, last.y * size.h);
  ctx.stroke();
}

/** The box a typed note covers, so the eraser can take the whole note. */
function textBox(ctx: CanvasRenderingContext2D, note: { text: string; size: number }, size: { w: number; h: number }) {
  const sizePx = Math.max(9, note.size * size.w);
  ctx.font = `700 ${Math.round(sizePx)}px "Caveat Variable", "Caveat", cursive`;
  const lines = note.text.split(/\r?\n/);
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width), 1);
  return { w: width, h: Math.max(1, lines.length) * sizePx * 1.12 };
}

export function InkCanvas({
  strokes,
  onChange,
  tool,
  disabled,
  onStrokeEnd,
  onPlaceText,
}: {
  strokes: Stroke[];
  onChange: (next: Stroke[]) => void;
  tool: "pen" | "eraser" | "text";
  disabled?: boolean;
  onStrokeEnd?: () => void;
  onPlaceText?: (point: { x: number; y: number }) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const drawing = useRef(false);
  const erasing = useRef(false);
  const current = useRef<Stroke | null>(null);
  const strokesRef = useRef(strokes);
  strokesRef.current = strokes;

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = canvas.width / Math.max(1, size.w);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    for (const s of strokesRef.current) paint(ctx, s, size);
    if (current.current) paint(ctx, current.current, size);
  }, [size]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      setSize({ w: rect.width, h: rect.height });
    };
    resize();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement ?? canvas);
    return () => ro.disconnect();
  }, []);

  // the handwriting face has to be in the document before a typed note is drawn
  useEffect(() => {
    let alive = true;
    loadHand().then(() => {
      if (alive) redraw();
    });
    return () => {
      alive = false;
    };
  }, [redraw]);

  useEffect(() => {
    redraw();
  }, [strokes, redraw]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / Math.max(1, rect.width),
      y: (e.clientY - rect.top) / Math.max(1, rect.height),
    };
  };

  const questionAt = (clientY: number) => {
    const paper = canvasRef.current?.parentElement;
    if (!paper) return 0;
    const blocks = paper.querySelectorAll<HTMLElement>("[data-q-answer]");
    for (const block of blocks) {
      const rect = block.getBoundingClientRect();
      if (clientY >= rect.top - 4 && clientY <= rect.bottom + 4) {
        return Number(block.dataset.qAnswer ?? 0);
      }
    }
    return blocks.length ? Number(blocks[blocks.length - 1].dataset.qAnswer ?? 0) : 0;
  };

  const eraseAt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const radius = 14;
    const x = e.clientX;
    const y = e.clientY;
    const ctx = canvasRef.current?.getContext("2d");
    const next = strokesRef.current.filter((s) => {
      const hit = s.points.some((p) => {
        const px = rect.left + p.x * rect.width;
        const py = rect.top + p.y * rect.height;
        return Math.hypot(px - x, py - y) < radius;
      });
      if (hit) return false;
      // a typed note is one object: touching any of it takes all of it
      if (s.t && ctx) {
        const box = textBox(ctx, s.t, { w: rect.width, h: rect.height });
        const left = rect.left + (s.points[0]?.x ?? 0) * rect.width;
        const top = rect.top + (s.points[0]?.y ?? 0) * rect.height;
        return !(x >= left - 4 && x <= left + box.w + 8 && y >= top - 4 && y <= top + box.h + 8);
      }
      return true;
    });
    if (next.length !== strokesRef.current.length) onChange(next);
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    if (tool === "eraser") {
      erasing.current = true;
      eraseAt(e);
      return;
    }
    if (tool === "text") {
      onPlaceText?.(point(e));
      return;
    }
    drawing.current = true;
    const p = point(e);
    const rect = e.currentTarget.getBoundingClientRect();
    const pressure = e.pointerType === "pen" ? Math.max(0.25, e.pressure || 0.5) : 0.6;
    const widthPx = 1.6 + pressure * 3.2;
    current.current = {
      q: questionAt(e.clientY),
      w: widthPx / Math.max(1, rect.width),
      points: [{ ...p, p: pressure }],
    };
    redraw();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    if (erasing.current) {
      eraseAt(e);
      return;
    }
    if (!drawing.current || !current.current) return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [];
    const raw = events.length ? events : [e.nativeEvent];
    for (const ev of raw) {
      const pressure = ev.pointerType === "pen" ? Math.max(0.25, ev.pressure || 0.5) : 0.6;
      current.current.points.push({
        x: (ev.clientX - rect.left) / Math.max(1, rect.width),
        y: (ev.clientY - rect.top) / Math.max(1, rect.height),
        p: pressure,
      });
    }
    redraw();
  };

  const up = () => {
    if (erasing.current) {
      erasing.current = false;
      return;
    }
    if (!drawing.current) return;
    drawing.current = false;
    if (current.current && current.current.points.length > 0) {
      const next = [...strokesRef.current, current.current];
      onChange(next);
      onStrokeEnd?.();
    }
    current.current = null;
    redraw();
  };

  return (
    <canvas
      ref={canvasRef}
      className={`ws-canvas ${tool === "text" ? "is-text" : ""}`}
      style={disabled ? { cursor: "default", pointerEvents: "none" } : undefined}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => {
        if (drawing.current) up();
      }}
      aria-label="Write your answer here with a finger, a pen, or the keyboard"
    />
  );
}
