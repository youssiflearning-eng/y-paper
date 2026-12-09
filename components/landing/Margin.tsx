import { HandArrow, Scribble } from '@/components/Marks';
import { CheckIcon, CrossIcon, TargetIcon } from '@/components/ui/Icons';

/**
 * The margin.
 *
 * The page was missing the one thing a student would recognise instantly: the
 * marks a marker writes in the margin. This section is that margin, blown up —
 * a question, an answer, and beside it the three things a person writes when
 * they read it: a tick, a score, and a note in the gap.
 *
 * It is here because it is the product's actual promise, and because the
 * landing page had four sections that all said the same thing in the same
 * shape. This one is a different shape.
 */
export function Margin() {
  return (
    <section className="section margin" id="the-margin">
      <div className="margin__grid">
        <div className="margin__copy" data-reveal="stagger">
          <p className="section__eyebrow">In the margin</p>
          <h2 className="section__title">
            Someone reads it <Scribble>line by line</Scribble>.
          </h2>
          <p className="section__lead">
            Not a score at the end. A tick where you earned it, a cross where you did not, the
            reason in the gap, and the habit that would have kept the mark.
          </p>

          <ul className="margin__list">
            <li>
              <span className="margin__bullet margin__bullet--ok">
                <CheckIcon size={13} />
              </span>
              <span>
                <b>Every part, on its own.</b> Two out of two here, one out of three there — the
                mark scheme, part by part, not an average.
              </span>
            </li>
            <li>
              <span className="margin__bullet">
                <CrossIcon size={13} />
              </span>
              <span>
                <b>The reason you lost it.</b> A missing unit, a rounded answer, a word the mark
                scheme wanted — named.
              </span>
            </li>
            <li>
              <span className="margin__bullet">
                <TargetIcon size={13} />
              </span>
              <span>
                <b>What to do next time.</b> One habit, in a sentence, written where you will
                actually read it.
              </span>
            </li>
          </ul>
        </div>

        {/* the page, with the marks on it */}
        <div className="margin__page" data-reveal="scale" data-reveal-delay="120">
          <div className="margin__sheet">
            <p className="margin__q">
              <b>3 (b)</b> A ball is dropped from a height of 20 m. Calculate the work done by
              gravity. <span className="margin__marks">[3]</span>
            </p>

            <p className="margin__a">W = mgh = 0.20 × 9.8 × 20 = 39</p>

            <p className="margin__tick">
              <CheckIcon size={15} />
              <span>method and substitution</span>
              <b>2/3</b>
            </p>

            <p className="margin__cross">
              <CrossIcon size={15} />
              <span>no unit — the answer is 39.2 J</span>
            </p>

            <p className="margin__note">
              write the unit <br />
              every single time
              <HandArrow className="margin__arrow" />
            </p>
          </div>

          {/* the pen cap, so the picture reads as a page on a desk */}
          <span className="margin__cap" aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}
