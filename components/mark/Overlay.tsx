import { Fragment } from 'react';
import type { CSSProperties } from 'react';
import type { MarkingSpec } from '@/lib/marking/schema';

interface Props {
  spec: MarkingSpec;
  /** 1 = one PDF point is one CSS pixel. */
  scale: number;
  /** The hero plays the marks in; the workspace shows them. */
  animated?: boolean;
  className?: string;
}

/**
 * The one renderer for a marked page.
 *
 * The landing hero and the workspace both draw the same spec through this
 * component, so the hero and the viewer agree to the pixel.
 */
export function MarkOverlay({ spec, scale, animated = false, className }: Props) {
  const s = scale;
  return (
    <div className={`overlay ${className ?? ''}`} aria-hidden="true">
      {spec.items.map((item, index) => {
        const wrong = item.verdict === 'wrong';
        return (
          <Fragment key={`${item.qid}-${index}`}>
            {item.bands.map((band, b) => (
              <div
                key={`band-${b}`}
                className={`overlay__band${animated ? ' overlay__anim--band' : ''}`}
                style={{
                  '--i': index,
                  left: `${band.x0 * s}px`,
                  top: `${band.y0 * s}px`,
                  width: `${(band.x1 - band.x0) * s}px`,
                  height: `${(band.y1 - band.y0) * s}px`,
                  background: wrong ? 'var(--band-red)' : 'var(--band-green)',
                } as CSSProperties}
              />
            ))}

            {item.score ? (
              <div
                className={`overlay__score${animated ? ' overlay__anim--score' : ''}`}
                style={{
                  '--i': index,
                  left: `${item.score.x * s}px`,
                  top: `${item.score.y * s}px`,
                  fontSize: `${22 * s}px`,
                  color: item.score.color === 'red' ? 'var(--danger)' : 'var(--accent)',
                } as CSSProperties}
              >
                {item.score.text}
              </div>
            ) : null}

            {item.card ? (
              <div
                className={`overlay__card ${wrong ? 'overlay__card--err' : 'overlay__card--note'}${
                  animated ? ' overlay__anim--card' : ''
                }`}
                style={{
                  '--i': index,
                  left: `${item.card.x * s}px`,
                  top: `${item.card.y * s}px`,
                  width: `${item.card.width * s}px`,
                  fontSize: `${8.6 * s}px`,
                  padding: `${4.6 * s}px ${5.4 * s}px`,
                  borderRadius: `${5 * s}px`,
                } as CSSProperties}
              >
                <div className="overlay__tag" style={{ fontSize: `${9.4 * s}px` }}>
                  {item.card.tag}
                </div>
                {item.card.issue ? <div className="overlay__issue">{item.card.issue}</div> : null}
                {item.card.correction ? (
                  <div
                    className="overlay__ans"
                    style={{
                      fontSize: `${8.9 * s}px`,
                      padding: `${2.6 * s}px ${3.4 * s}px`,
                      borderRadius: `${3.5 * s}px`,
                      marginBottom: `${2.6 * s}px`,
                    }}
                  >
                    {item.card.correction}
                  </div>
                ) : null}
                {item.card.tip ? <div className="overlay__tip">{item.card.tip}</div> : null}
              </div>
            ) : null}
          </Fragment>
        );
      })}
    </div>
  );
}
