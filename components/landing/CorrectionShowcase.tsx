import fixture from '../../public/landing/landing-fixture.json';
import type { MarkingSpec } from '@/lib/marking/schema';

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
        <div className="reveal">
          <p className="section__eyebrow">What comes back</p>
          <h2 className="section__title">
            The marks, and the reason for <em>every mark lost</em>.
          </h2>
          <p className="section__lead">
            A correction is not a number. It says which part lost marks, what the mark scheme
            wanted instead, and the one habit that would have earned it.
          </p>

          <ul className="show__list">
            <li className="reveal reveal--slow">
              <span className="show__tick" aria-hidden="true">
                ✓
              </span>
              <span>
                <b>Every part is scored on its own.</b>
                Two out of two here, one out of three there — the marks are written beside the
                question, in your handwriting’s place, not hidden in a list.
              </span>
            </li>
            <li className="reveal reveal--slow">
              <span className="show__tick" aria-hidden="true">
                ✓
              </span>
              <span>
                <b>The reason, not just the number.</b>
                The correction names the mistake — a missing unit, a rounded answer — and shows
                the answer the mark scheme wanted.
              </span>
            </li>
            <li className="reveal reveal--slow">
              <span className="show__tick" aria-hidden="true">
                ✓
              </span>
              <span>
                <b>Five pages a day, and a page that fails costs nothing.</b>
                If a page cannot be marked, it is given straight back and you can try it again.
              </span>
            </li>
          </ul>
        </div>

        <div className="show__panel glass reveal reveal--fade" aria-label="An example correction">
          <div className="show__panel-head">
            <div>
              <span className="show__panel-eyebrow">Correction</span>
              <h3 className="show__panel-title">Page 1</h3>
            </div>
            <span className="show__panel-total">
              {SPEC.total.awarded} / {SPEC.total.max}
            </span>
          </div>

          <div className="show__panel-body">
            {withoutCard ? (
              <div className="show__item">
                <div className="show__item-head">
                  <span className="show__tag">{withoutCard.qid} · full marks</span>
                  <span className="show__score">{withoutCard.score?.text}</span>
                </div>
                <p className="show__issue">
                  The force on the ball, and its size. Written and correct.
                </p>
              </div>
            ) : null}

            {withCard?.card ? (
              <div className="show__item show__item--wrong">
                <div className="show__item-head">
                  <span className="show__tag">{withCard.card.tag}</span>
                  <span className="show__score show__score--bad">{withCard.score?.text}</span>
                </div>
                <p className="show__issue">{withCard.card.issue}</p>
                <p className="show__correction">{withCard.card.correction}</p>
                <p className="show__tip">{withCard.card.tip}</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
