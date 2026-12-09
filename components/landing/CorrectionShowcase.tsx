import fixture from '../../public/landing/landing-fixture.json';
import type { MarkingSpec } from '@/lib/marking/schema';
import { CheckIcon, CrossIcon, LockIcon } from '@/components/ui/Icons';
import { Sweep } from '@/components/Marks';

/**
 * What comes back: the correction, in the shape it arrives in.
 *
 * The panel is built from the same fixture the landing demonstration plays
 * back, and it is the product's own layout — the same head, the same tag, the
 * same correction and the same tip — so what a student is shown here is what
 * they get.
 */
const SPEC = fixture.spec as MarkingSpec;

export function CorrectionShowcase() {
  const withCard = SPEC.items.find((item) => item.card);
  const withoutCard = SPEC.items.find((item) => !item.card);

  return (
    <section className="section" id="the-correction">
      <div className="show">
        <div data-reveal="stagger">
          <p className="section__eyebrow">What comes back</p>
          <h2 className="section__title">
            The marks, and the reason for <Sweep>every mark lost</Sweep>.
          </h2>
          <p className="section__lead">
            A correction is not a number. It says which part lost marks, what the mark scheme
            wanted instead, and the one habit that would have earned it.
          </p>

          <ul className="show__points" style={{ marginTop: 32 }}>
            <li className="show__point">
              <span className="show__mark">
                <CheckIcon size={16} />
              </span>
              <span>
                <b>Every part is scored on its own.</b>
                <span>
                  Two out of two here, one out of three there — written beside the question, in the
                  place of the answer, not buried in a list.
                </span>
              </span>
            </li>
            <li className="show__point">
              <span className="show__mark">
                <CrossIcon size={16} />
              </span>
              <span>
                <b>The reason, not just the number.</b>
                <span>
                  The correction names the mistake — a missing unit, a rounded answer — and shows
                  the answer the mark scheme wanted.
                </span>
              </span>
            </li>
            <li className="show__point">
              <span className="show__mark">
                <LockIcon size={16} />
              </span>
              <span>
                <b>Five pages a day, and a page that fails is free.</b>
                <span>
                  If a page cannot be marked it is handed straight back, so a bad connection never
                  costs you a page.
                </span>
              </span>
            </li>
          </ul>
        </div>

        <div className="specimen" data-reveal="scale" aria-label="An example correction">
          <span className="specimen__tag">An example</span>
          <div className="cp" style={{ border: 0 }}>
            <div className="cp__head">
              <span className="cp__title">Page 1 · the correction</span>
              <span className="tag tag--brand">
                {SPEC.total.awarded} / {SPEC.total.max} marks
              </span>
            </div>
            <div className="cp__body">
              {withoutCard ? (
                <div className="cp__item">
                  <div className="cp__q">
                    <span>{withoutCard.qid}</span>
                    <i>{withoutCard.score?.text}</i>
                  </div>
                  <p className="cp__text">
                    The force on the ball, and its size. Written and correct.
                  </p>
                </div>
              ) : null}

              {withCard?.card ? (
                <div className="cp__item">
                  <div className="cp__q">
                    <span>{withCard.card.tag}</span>
                    <i>{withCard.score?.text}</i>
                  </div>
                  <p className="cp__text">{withCard.card.issue}</p>
                  <p className="cp__text" style={{ marginTop: 8, color: 'var(--ink)' }}>
                    {withCard.card.correction}
                  </p>
                  <p className="cp__text" style={{ marginTop: 8, color: 'var(--muted)' }}>
                    {withCard.card.tip}
                  </p>
                </div>
              ) : null}
            </div>
            <div className="cp__foot">
              <span className="hint">
                <CheckIcon size={13} />
                Marked against the mark scheme you brought
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
