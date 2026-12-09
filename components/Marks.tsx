/**
 * The marks a person makes on a page.
 *
 * Three tiny primitives, no JavaScript, no measurement:
 *
 *   <Sweep>    a marker line laid under a word
 *   <Scribble> a hand underline drawn under a word
 *   <Circled>  a hand ring closed round a word
 *
 * Each one animates itself as it scrolls into view through the same `.is-in`
 * that the Reveal component writes, so they cost nothing beyond the markup and
 * they cannot fail closed — outside `.js` the stroke is drawn at rest, which is
 * also exactly what a browser with no script and a student who asked for less
 * motion should see.
 */

interface MarkProps {
  children: React.ReactNode;
  /** Milliseconds to wait after the word arrives. */
  delay?: number;
  /** For a sweep: the colour of the marker. */
  tone?: 'soft' | 'solid';
  className?: string;
}

/** A marker line pulled across a word. */
export function Sweep({ children, delay = 0, tone = 'soft', className }: MarkProps) {
  return (
    <span
      className={`sweep${tone === 'solid' ? ' sweep--solid' : ''}${className ? ` ${className}` : ''}`}
      style={delay ? ({ '--sweep-delay': `${delay}ms` } as React.CSSProperties) : undefined}
    >
      {children}
    </span>
  );
}

/**
 * A hand underline.
 *
 * Two strokes rather than one, and neither is straight: the first runs long and
 * low, the second sits above it and stops short. That is what an underline
 * drawn by a person looks like, and it is the whole reason this reads as a mark
 * rather than as a border.
 */
export function Scribble({ children, delay = 0, className }: MarkProps) {
  return (
    <span
      className={`scribble${className ? ` ${className}` : ''}`}
      style={delay ? ({ transitionDelay: `${delay}ms` } as React.CSSProperties) : undefined}
    >
      {children}
      <svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <path d="M3 11.5C34 4.5 74 3.2 112 6.1c29 2.2 58 3.4 85 1.4" />
        <path d="M18 14.6C56 9.4 104 8.6 148 10.4c16 0.7 31 1.1 46 0.6" opacity="0.55" />
      </svg>
    </span>
  );
}

/** A hand ring, closed round a word — the way a marker draws attention. */
export function Circled({ children, className }: MarkProps) {
  return (
    <span className={`circled${className ? ` ${className}` : ''}`}>
      {children}
      <svg viewBox="0 0 224 108" preserveAspectRatio="none" aria-hidden="true" focusable="false">
        {/*
          A hand-drawn ring that fills its viewBox edge to edge, so the CSS
          box and the drawn ellipse are the same size. It overshoots its
          start point (that is the little tail at the left) the way a real
          pen does when someone circles a word.
        */}
        <path pathLength={100} d="M12 96C-2 74 1 26 22 9 44-7 96 1 132 6c40 6 76 22 84 44 8 23-19 44-56 52-40 9-92 5-118-13" />
      </svg>
    </span>
  );
}

/** A hand arrow, for a margin note. */
export function HandArrow({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 46 30"
      className={className}
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 4c9 2 17 7 24 14 3 3 5 6 6 9" />
      <path d="M26 24l7 3 2-7" />
    </svg>
  );
}
