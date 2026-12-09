'use client';

import type { MarkingSpec } from '@/lib/marking/schema';

export type PanelState = 'idle' | 'marking' | 'done';

interface Props {
  state: PanelState;
  pageNo: number | null;
  spec: MarkingSpec | null;
  exportReady: boolean;
  onDownload: () => void;
}

/**
 * The correction, on the right.
 *
 * Inside the app the correction does not paint itself over the student's
 * writing: it arrives in its own column, part by part, the way it was written.
 */
export function CorrectionPanel({ state, pageNo, spec, exportReady, onDownload }: Props) {
  return (
    <aside className="panel" aria-label="Correction">
      <div className="panel__head">
        <span className="panel__eyebrow">Correction</span>
        <h2 className="panel__title">
          {state === 'done' && pageNo ? `Page ${pageNo}` : 'This page'}
        </h2>
      </div>

      <div className="panel__scroll">
        {state === 'idle' ? (
          <p className="panel__empty">
            Write your answer on the page, then press <strong>Mark this page</strong>. The
            correction arrives here, part by part.
          </p>
        ) : null}

        {state === 'marking' ? (
          <>
            <div className="panel__busy">
              <span className="panel__spinner" aria-hidden="true" />
              <span>Marking this page…</span>
            </div>
            <ul className="panel__steps">
              <li>Reading the handwriting</li>
              <li>Scoring each part</li>
              <li>Writing the correction</li>
            </ul>
          </>
        ) : null}

        {state === 'done' && spec ? (
          <>
            <div className="panel__total">
              <span className="panel__total-label">This page</span>
              <span className="panel__total-score">
                {spec.total.awarded} / {spec.total.max}
              </span>
            </div>

            {spec.items.map((item, index) => {
              const wrong = item.verdict === 'wrong';
              const score = item.score?.text ?? '';
              return (
                <div
                  key={`${item.qid}-${index}`}
                  className={`panel__item${wrong ? ' panel__item--wrong' : ''}`}
                  style={{ '--i': index } as React.CSSProperties}
                >
                  <div className="panel__item-head">
                    <span className="panel__tag">
                      {item.card?.tag ?? item.qid}
                    </span>
                    {score ? (
                      <span className={`panel__score${wrong ? ' panel__score--bad' : ''}`}>
                        {score}
                      </span>
                    ) : null}
                  </div>

                  {item.card?.issue ? (
                    <p className="panel__issue">{item.card.issue}</p>
                  ) : null}

                  {item.card?.correction ? (
                    <div className="panel__correction">{item.card.correction}</div>
                  ) : null}

                  {item.card?.tip ? <p className="panel__tip">{item.card.tip}</p> : null}
                </div>
              );
            })}

            <div className="panel__export">
              <button
                type="button"
                className="btn btn--primary"
                onClick={onDownload}
                disabled={!exportReady}
              >
                {exportReady ? 'Download the marked PDF' : 'Preparing the marked PDF…'}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </aside>
  );
}
