'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { MarkOverlay } from '@/components/mark/Overlay';
import type { MarkingSpec } from '@/lib/marking/schema';
import fixture from '../../public/landing/landing-fixture.json';

interface HandwritingLine {
  id: string;
  text: string;
  box: { x: number; y: number; w: number; h: number };
  size: number;
}

const LINES = fixture.handwriting as HandwritingLine[];
const SPEC = fixture.spec as MarkingSpec;
const PAGE = fixture.page;

/** The two beats: the handwriting, then the marks. */
const SOLVE_MS = 4600;
const CORRECT_MS = 4600;
const END_MS = SOLVE_MS + CORRECT_MS + 1400;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

function useHandFontFamily() {
  const [family, setFamily] = useState('cursive');
  useEffect(() => {
    const read = () => {
      const value = getComputedStyle(document.documentElement)
        .getPropertyValue('--font-hand')
        .trim();
      if (value) setFamily(`"${value}", "Gochi Hand", cursive`);
    };
    read();
    document.fonts?.ready.then(read).catch(() => undefined);
  }, []);
  return family;
}

/** Measure a string in the handwritten face, in pixels. */
function useMeasuredWidth(text: string, size: number, family: string) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    let cancelled = false;
    const measure = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.font = `${size}px ${family}`;
      const w = ctx.measureText(text).width;
      if (!cancelled) setWidth(w);
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [text, size, family]);
  return width;
}

function HandwritingLineView({
  line,
  family,
  scale,
  delay,
}: {
  line: HandwritingLine;
  family: string;
  scale: number;
  delay: number;
}) {
  const target = line.size * scale;
  const measured = useMeasuredWidth(line.text, target, family);
  const fit = measured > 0 ? Math.min(1.3, (line.box.w * scale) / measured) : 1;
  const fontSize = target * fit;
  return (
    <>
      <div
        className="demo__inkline"
        style={
          {
            left: `${line.box.x * scale}px`,
            top: `${line.box.y * scale}px`,
            width: `${line.box.w * scale}px`,
            height: `${line.box.h * scale}px`,
            fontSize: `${fontSize}px`,
            lineHeight: `${line.box.h * scale}px`,
            '--delay': `${delay}ms`,
          } as CSSProperties
        }
      >
        {line.text}
      </div>
      <div
        className="demo__pencil"
        style={
          {
            left: `${line.box.x * scale}px`,
            top: `${(line.box.y + line.box.h * 0.35) * scale}px`,
            '--w': `${line.box.w * scale}px`,
            '--delay': `${delay}ms`,
          } as CSSProperties
        }
      />
    </>
  );
}

/**
 * The landing demonstration, on an iPad.
 *
 * It is the product doing the two things it does, in the product's own
 * components: a Physics question is answered in handwriting, the page is marked,
 * and the marks come back. It runs from a fixture in the repo, so it paints in
 * under a second, costs nothing and keeps working when the model is
 * rate-limited. No API call, no key, no network after the first paint.
 */
export function IpadDemo() {
  const reduced = useReducedMotion();
  const family = useHandFontFamily();
  const pageRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);
  const [run, setRun] = useState(0);
  const [clock, setClock] = useState(0);
  const [paused, setPaused] = useState(false);
  const [started, setStarted] = useState(false);

  // the page drives the scale, so the ink and the marks agree with the paper
  useEffect(() => {
    const el = pageRef.current;
    if (!el) return;
    const update = () => {
      const width = el.getBoundingClientRect().width;
      if (width > 0) setScale(width / PAGE.width);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // off-screen and hidden tabs: the timeline pauses
  useEffect(() => {
    const onVisibility = () => setPaused(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVisibility);
    const el = rootRef.current;
    let io: IntersectionObserver | null = null;
    if (el) {
      io = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) setPaused(true);
            else setPaused(document.visibilityState === 'hidden');
          }
        },
        { threshold: 0.01 },
      );
      io.observe(el);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      io?.disconnect();
    };
  }, []);

  // the clock: one timeline, pausable
  useEffect(() => {
    if (!started || reduced) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      if (!paused) {
        setClock((c) => {
          const next = c + dt;
          return next > END_MS ? END_MS : next;
        });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [started, reduced, paused]);

  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setStarted(true), 120);
    return () => window.clearTimeout(id);
  }, [reduced]);

  /**
   * The demonstration runs itself, and runs again.
   *
   * There is no button on the tablet: a control inside a picture of a product
   * is a lie about what the picture is, and a student should not have to press
   * "Replay" to see the thing the page is about. The clock loops instead, so
   * the page is always in the middle of showing itself.
   */
  useEffect(() => {
    if (reduced || clock < END_MS) return;
    const id = window.setTimeout(() => {
      setRun((r) => r + 1);
      setClock(0);
    }, 2600);
    return () => window.clearTimeout(id);
  }, [clock, reduced]);

  const phase = useMemo(() => {
    if (reduced && !started) return 'end';
    if (clock < SOLVE_MS) return 'writing';
    if (clock < SOLVE_MS + CORRECT_MS) return 'marking';
    return 'marked';
  }, [clock, reduced, started]);

  const status = useMemo(() => {
    if (reduced && !started) return 'The page, marked.';
    if (phase === 'writing') return 'Writing the answer…';
    if (phase === 'marking') return 'Marking this page…';
    return 'Marked — 3 of 5.';
  }, [phase, reduced, started]);

  return (
    <div
      className={`ipad ${phase === 'end' || (reduced && !started) ? 'is-end' : 'is-playing'}${
        paused ? ' is-paused' : ''
      }`}
      ref={rootRef}
    >
      <div className="ipad__device">
        <span className="ipad__camera" aria-hidden="true" />
        <div className="ipad__screen">
          <div className="ipad__appbar">
            <span className="ipad__brand">y-Paper</span>
            <span className="ipad__chip">2 of 5 pages left today</span>
          </div>

          <div className="ipad__stage">
            <div className="demo" style={{ '--solve-ms': `${SOLVE_MS}ms` } as CSSProperties}>
              <div className="demo__page" ref={pageRef}>
                {/* the printed page — a y-Paper original, not a real paper */}
                <img src={fixture.sample} alt="" width={PAGE.width} height={PAGE.height} />
                <div className="demo__layer" key={run}>
                  {LINES.map((line, index) => (
                    <HandwritingLineView
                      key={line.id}
                      line={line}
                      family={family}
                      scale={scale}
                      delay={300 + index * 2000}
                    />
                  ))}
                  <MarkOverlay spec={SPEC} scale={scale} animated />
                </div>
              </div>
            </div>
          </div>

          <div className="ipad__dock">
            <span className="ipad__button">Mark this page</span>
            <span className="ipad__status" role="status">
              {status}
            </span>

          </div>
        </div>
      </div>

      <p className="visually-hidden">
        A demonstration on a tablet: a student writes an answer on a Physics question page,
        presses Mark this page, and the page comes back marked — the credited line is highlighted
        green, the line that lost a mark is highlighted red, a handwritten score of 2 out of 2 and
        a score of 1 out of 3 are written beside the printed mark boxes, and a feedback card with
        the model answer appears in the blank space.
      </p>
    </div>
  );
}
