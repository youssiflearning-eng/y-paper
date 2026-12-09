"use client";

import { useScrollProgress, useReducedMotion, useWide } from "@/lib/hooks";

const STEPS = [
  {
    n: 1,
    title: "Pick a paper",
    body: "Choose a subject and a past paper. You see how many pages it has before you open it.",
    caption: "pick one",
  },
  {
    n: 2,
    title: "Write on your phone",
    body: "Use your finger or a pen. Your page saves as you go.",
    caption: "write the answer",
  },
  {
    n: 3,
    title: "Mark a page",
    body: "Each corrected page costs 1 credit. You always see the price first.",
    caption: "see what you lost",
  },
];

function StatusBar() {
  return (
    <div className="phone__status" aria-hidden>
      <span>9:41</span>
      <span className="phone__status-icons">
        <i /> <i /> <b />
      </span>
    </div>
  );
}

function ScreenLibrary() {
  return (
    <div className="phone__pane">
      <p className="phone__label">choose your paper</p>
      <p className="phone__title">0620/42</p>
      <div className="phone__row">
        <span>0620/42</span>
        <span>16 pages</span>
      </div>
      <div className="phone__row">
        <span>0610/42</span>
        <span>16 pages</span>
      </div>
      <div className="phone__row">
        <span>0625/42</span>
        <span>16 pages</span>
      </div>
      <p className="phone__note">Extended papers only.</p>
      <span className="phone__cta" aria-hidden>
        Open paper
      </span>
    </div>
  );
}

function ScreenWrite({ live }: { live: boolean }) {
  return (
    <div className="phone__pane">
      <p className="phone__prompt">Question 1 (2 marks)</p>
      <p className="phone__q">State two properties of metals</p>
      <div className="phone__answer">
        <span className={`phone__ink hand ${live ? "is-written" : ""}`}>conduct electricity</span>
      </div>
      <div className="phone__bar">
        <span className="phone__cta phone__cta--solid">Mark this page · 1 credit</span>
      </div>
    </div>
  );
}

function ScreenMarked() {
  return (
    <div className="phone__pane">
      <div className="phone__rail-head">
        <span className="hand">Your corrections</span>
        <span className="hand">3 / 5</span>
      </div>
      <div className="phone__mini-row">
        <span className="phone__mini-num hand">1</span>
        <span className="phone__mini-title">Metal properties</span>
        <span className="phone__mini-score hand is-green">2/2</span>
      </div>
      <div className="phone__mini-row is-open">
        <span className="phone__mini-num hand">2</span>
        <span className="phone__mini-title">Making crystals</span>
        <span className="phone__mini-score hand is-red">1/3</span>
      </div>
      <p className="phone__mini-label">Marks</p>
      <p className="phone__mini-line">✓ (1) Heats the solution</p>
      <p className="phone__mini-line">✕ (1) Stops heating when crystals begin to form</p>
      <p className="phone__mini-line">✕ (1) Leaves it to cool, then filters and dries</p>
    </div>
  );
}

export function PhoneMock({ step, live }: { step: number; live?: boolean }) {
  return (
    <div className="phone" aria-hidden>
      <div className="phone__screen">
        <StatusBar />
        <div className="phone__screens">
          <div className={`phone__screen-layer ${step === 0 ? "is-on" : ""}`}>
            <ScreenLibrary />
          </div>
          <div className={`phone__screen-layer ${step === 1 ? "is-on" : ""}`}>
            <ScreenWrite live={!!live && step === 1} />
          </div>
          <div className={`phone__screen-layer ${step === 2 ? "is-on" : ""}`}>
            <ScreenMarked />
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowItWorks() {
  const [ref, progress] = useScrollProgress<HTMLDivElement>();
  const wide = useWide(900);
  const reduced = useReducedMotion();
  const pinned = wide && !reduced;
  const step = Math.min(2, Math.floor(progress * 3));

  const goTo = (i: number) => {
    if (!pinned || !ref.current) {
      document.getElementById(`step-${i + 1}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const el = ref.current;
    const top = el.offsetTop + (el.offsetHeight - window.innerHeight) * ((i + 0.5) / 3);
    window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <section id="how-it-works" className={`how ${pinned ? "is-pinned" : ""}`} ref={ref}>
      <div className="how__pin">
        <div className="shell how__grid">
          <div className="how__copy">
            <p className="ink-label">how it works</p>
            <h2 className="section-title">
              Three steps. Your
              <br />
              handwriting does the rest.
            </h2>
            <ol className="steps">
              {STEPS.map((s, i) => (
                <li
                  key={s.n}
                  id={`step-${s.n}`}
                  className={`step ${pinned ? (step === i ? "is-active" : "") : "is-always"}`}
                >
                  <button type="button" className="step__button" onClick={() => goTo(i)}>
                    <span className="step__num hand">{s.n}</span>
                    <span className="step__text">
                      <span className="step__title">{s.title}</span>
                      <span className="step__body">{s.body}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="how__stage">
            <PhoneMock step={pinned ? step : 0} live={!pinned || step === 1} />
            {pinned && (
              <p key={step} className="phone-caption hand">
                {STEPS[step].caption}
              </p>
            )}
          </div>
        </div>
      </div>

      {!pinned && (
        <div className="shell how__stacked">
          {STEPS.map((s, i) => (
            <div className="how__stacked-item" key={s.n}>
              <PhoneMock step={i} live={i === 1} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
