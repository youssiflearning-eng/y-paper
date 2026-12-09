'use client';

import type { MarkingSpec } from '@/lib/marking/schema';
import { CheckIcon, CrossIcon, DownloadIcon, TargetIcon } from '@/components/ui/Icons';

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
 * It does not paint over the student's writing: it arrives in its own column,
 * a part at a time, the way it was written. A page with no correction is not
 * an empty box — it says what to do next.
 */
export function CorrectionPanel({ state, pageNo, spec, exportReady, onDownload }: Props) {
  const awarded = spec?.total.awarded ?? 0;
  const max = spec?.total.max ?? 0;
  const percent = max > 0 ? Math.round((awarded / max) * 100) : 0;

  return (
    <aside className="cp" aria-label="Correction" aria-live="polite">
      <div className="cp__head">
        <span className="cp__title">Correction</span>
        {state === 'done' && pageNo ? (
          <span className="tag tag--brand">Page {pageNo}</span>
        ) : (
          <span className="tag">{state === 'marking' ? 'Marking' : 'Waiting'}</span>
        )}
      </div>

      <div className="cp__body">
        {state === 'idle' ? (
          <div className="cp__idle">
            <span className="show__mark" aria-hidden="true" style={{ margin: '0 auto' }}>
              <TargetIcon size={16} />
            </span>
            <b>Nothing marked on this page yet.</b>
            <span>
              Write your answer with the pen, then press <strong>Mark this page</strong>. Every
              part is scored against the mark scheme, and the correction arrives here.
            </span>
          </div>
        ) : null}

        {state === 'marking' ? (
          <div className="cp__idle">
            <span className="panel__spinner" aria-hidden="true" />
            <b>Marking this page…</b>
            <span>Reading the handwriting, scoring each part, and writing the correction.</span>
          </div>
        ) : null}

        {state === 'done' && spec ? (
          <>
            <div className="cp__score">
              <b>{awarded}</b>
              <span>/ {max}</span>
              <small>{percent}%</small>
            </div>

            <ul className="cp__list">
              {spec.items.map((item, index) => {
                const wrong = item.verdict === 'wrong';
                const score = item.score?.text ?? '';
                return (
                  <li className="cp__item" key={`${item.qid}-${index}`}>
                    <div className="cp__q">
                      <span aria-hidden="true" style={{ display: 'inline-flex', marginRight: 2 }}>
                        {wrong ? (
                          <CrossIcon size={13} className="cp__icon--bad" />
                        ) : (
                          <CheckIcon size={13} className="cp__icon--ok" />
                        )}
                      </span>
                      <span>{item.card?.tag ?? item.qid}</span>
                      {score ? <i>{score}</i> : null}
                    </div>

                    {item.card?.issue ? <p className="cp__text">{item.card.issue}</p> : null}

                    {item.card?.correction ? (
                      <p className="cp__text" style={{ color: 'var(--ink)', marginTop: 6 }}>
                        {item.card.correction}
                      </p>
                    ) : null}

                    {item.card?.tip ? (
                      <p className="cp__text" style={{ color: 'var(--muted)', marginTop: 6 }}>
                        {item.card.tip}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        ) : null}
      </div>

      {state === 'done' ? (
        <div className="cp__foot">
          <button
            type="button"
            className="btn btn--ghost btn--block btn--sm"
            onClick={onDownload}
            disabled={!exportReady}
          >
            <DownloadIcon size={14} />
            {exportReady ? 'Download the marked PDF' : 'Preparing the marked PDF…'}
          </button>
        </div>
      ) : null}
    </aside>
  );
}
