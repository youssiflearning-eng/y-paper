/**
 * The three steps, each with a piece of the product in it.
 *
 * The pictures are the product's own shapes — the picker, a page being written
 * on, a correction card — drawn in the product's own colours. Nothing here is
 * a screenshot, so nothing here can go out of date.
 */
export function Steps() {
  return (
    <section className="section" id="how-it-works">
      <p className="section__eyebrow">How it works</p>
      <h2 className="section__title">
        Three steps, and the page comes back <em>marked</em>.
      </h2>
      <p className="section__lead">
        A paper you already have, a pen you already own, and a page at a time. Nothing is
        uploaded to be marked except the page you press the button on.
      </p>

      <div className="lp-steps">
        <article className="lp-step glass reveal">
          <span className="lp-step__n">01</span>
          <h3 className="lp-step__title">Choose a paper</h3>
          <p className="lp-step__body">
            Biology, Chemistry and Physics — every year of the current syllabus, both sessions.
            Bring the paper you have been given.
          </p>
          <div className="lp-step__art art-picker" aria-hidden="true">
            <span className="is-on">Biology</span>
            <span>Chemistry</span>
            <span>Physics</span>
          </div>
        </article>

        <article className="lp-step glass reveal reveal--slow">
          <span className="lp-step__n">02</span>
          <h3 className="lp-step__title">Write on the page</h3>
          <p className="lp-step__body">
            Write your answers straight on the question paper, on a tablet or a phone. The ink is
            yours, on your device, and it is saved as you write.
          </p>
          <div className="lp-step__art art-write" aria-hidden="true">
            <span className="art-write__q">Physics · Paper 2 · Question 3</span>
            <span className="art-write__line">
              <span className="art-write__ink">W = mgh = 0.20 × 9.8 × 20</span>
            </span>
          </div>
        </article>

        <article className="lp-step glass reveal reveal--later">
          <span className="lp-step__n">03</span>
          <h3 className="lp-step__title">Get the correction</h3>
          <p className="lp-step__body">
            Each part is scored, the marks are written onto the page, and the correction says what
            to fix — and why. A page that cannot be marked costs you nothing.
          </p>
          <div className="lp-step__art art-card" aria-hidden="true">
            <span className="art-card__row">
              <span className="art-card__tag">3(a) · full marks</span>
              <span className="art-card__score">2/2</span>
            </span>
            <span className="art-card__row">
              <span className="art-card__tag art-card__tag--bad">3(b) · −2 marks</span>
              <span className="art-card__score art-card__score--bad">1/3</span>
            </span>
          </div>
        </article>
      </div>
    </section>
  );
}
