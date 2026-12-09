import { PenIcon, BoltIcon, TargetIcon } from '@/components/ui/Icons';
import { Sweep, Scribble } from '@/components/Marks';

/**
 * The three steps.
 *
 * Each one carries a small, true picture of the product: the picker's own
 * chips, a line of ink on a ruled page, and a correction's own score. They are
 * drawn here rather than screenshotted, so they cannot go stale.
 */
export function Steps() {
  return (
    <section className="section" id="how-it-works">
      <p className="section__eyebrow" data-reveal="fade">
        How it works
      </p>
      <h2 className="section__title" data-reveal>
        Three steps, and the page comes back <Sweep tone="solid">marked</Sweep>.
      </h2>
      <p className="section__lead" data-reveal data-reveal-delay="90">
        A paper you already have, a pen you already own, and one page at a time. Nothing leaves
        your device except the page you press the button on.
      </p>

      <div className="lp-steps" data-reveal="stagger" data-reveal-delay="120">
        <article className="lp-step">
          <span className="lp-step__n">01</span>
          <h3 className="lp-step__title">Choose a paper</h3>
          <p className="lp-step__text">
            Biology, Chemistry and Physics — every year of the current syllabus, both series.
            Then bring the paper you have been given.
          </p>
          <div className="art-chips" aria-hidden="true">
            <span data-on="true">Biology</span>
            <span>Chemistry</span>
            <span>Physics</span>
          </div>
        </article>

        <article className="lp-step">
          <span className="lp-step__n">02</span>
          <h3 className="lp-step__title">Write on the page</h3>
          <p className="lp-step__text">
            Write your answers straight onto the question paper with the black pen, rub out a
            mistake with the eraser, and the ink is saved as you write.
          </p>
          <div className="art-write" aria-hidden="true">
            <span className="art-write__q">
              <PenIcon size={13} />
              Physics · Paper 2 · 3(a)
            </span>
            <span className="art-write__rule">
              <span className="art-write__ink">W = mgh = 0.20 × 9.8 × 20</span>
            </span>
          </div>
        </article>

        <article className="lp-step">
          <span className="lp-step__n">03</span>
          <h3 className="lp-step__title">Press “Mark this page”</h3>
          <p className="lp-step__text">
            Every part is scored against the mark scheme, the marks are written onto the page,
            and the correction says what to fix — and why. A page that fails costs nothing.
          </p>
          <div className="art-card" aria-hidden="true">
            <span className="art-card__row">
              <span className="art-card__tag">
                <TargetIcon size={12} />
                3(a) · full marks
              </span>
              <span className="art-card__score">2/2</span>
            </span>
            <span className="art-card__row">
              <span className="art-card__tag art-card__tag--bad">
                <BoltIcon size={12} />
                3(b) · −2 marks
              </span>
              <span className="art-card__score art-card__score--bad">1/3</span>
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
