"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PAPERS, SUBJECTS, paperLabel } from "@/lib/catalogue";
import { useReducedMotion } from "@/lib/hooks";
import { useStore } from "@/lib/store";
import { Glass, MintStage } from "../Glass";
import { GoogleG, PlusMinus } from "../icons";
import { Logo } from "../Logo";
import { Reveal, useInView } from "../Reveal";

function CreditDemo() {
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.5 });
  const [filled, setFilled] = useState(5);
  const [flash, setFlash] = useState(0);
  const reduced = useReducedMotion();
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setFilled(4);
      return;
    }
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setFilled(0);
    for (let i = 1; i <= 5; i++) {
      timers.current.push(setTimeout(() => setFilled(i), i * 160));
    }
    timers.current.push(setTimeout(() => setFilled(4), 5 * 160 + 600));
    return () => timers.current.forEach(clearTimeout);
  }, [inView, reduced]);

  const items = [
    { pages: "1 page", cost: "1 credit", n: 1 },
    { pages: "3 pages", cost: "3 credits", n: 3 },
    { pages: "5 pages", cost: "The whole day", n: 5 },
  ];

  return (
    <>
      <MintStage className="credits-card" circle={{ x: -22, y: -30, size: 104 }}>
        <div className="credits-card__inner" ref={ref}>
          <p className="credits-card__hand hand">Today</p>
          <Glass tone="light" radius={999} bend={24} className="credits-card__pill">
            <div className="dots dots--lg credits-card__dots">
              {[1, 2, 3, 4, 5].map((n) => (
                <span
                  key={n}
                  className={`dot ${n <= filled ? "is-filled" : ""} ${n <= flash ? "is-flash" : ""}`}
                />
              ))}
            </div>
            <p className="credits-card__count">{filled === 5 ? "5 of 5 left" : "4 of 5 left"}</p>
          </Glass>
          <p className="credits-card__note">Page 3 marked at 18:42, 1 credit used</p>
        </div>
      </MintStage>

      <div className="cost-cards">
        {items.map((c, i) => (
          <Reveal key={c.pages} delay={i * 80} className="cost-card" as="article">
            <div
              onMouseEnter={() => setFlash(c.n)}
              onMouseLeave={() => setFlash(0)}
              onFocus={() => setFlash(c.n)}
              onBlur={() => setFlash(0)}
              tabIndex={0}
              role="note"
            >
              <b>{c.pages}</b>
              <span>{c.cost}</span>
            </div>
          </Reveal>
        ))}
      </div>
    </>
  );
}

export function CreditsSection() {
  const { user, creditsLeft, countdownLabel, resetLabel, unlimited } = useStore();

  return (
    <section id="credits" className="credits">
      <div className="shell">
        <div className="credits__block">
          <Reveal className="credits__copy">
            <p className="ink-label">simple on purpose</p>
            <h2 className="section-title">
              <span className="credits__num">5</span> credits a day.
              <br />
              <span className="credits__num">1</span> credit for each corrected page.
            </h2>
            <p className="credits__lede">
              Writing is always free and so is reading your marked pages. A credit is spent only when you press
              Mark and a page comes back marked. You see the price before you press.
            </p>
            <p className="small muted">Credits come back every day. Unused credits do not carry over.</p>
            {user && (
              <p className="credits__you">
                {unlimited ? (
                  <>
                    You have <b>unlimited</b> marking on this account. Everyone else gets five pages a day.
                  </>
                ) : (
                  <>
                    You have <b>{creditsLeft} of 5</b> left today. New credits at {resetLabel}, in {countdownLabel}.
                  </>
                )}
              </p>
            )}
          </Reveal>
          <Reveal className="credits__side" delay={120}>
            <CreditDemo />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const MEANINGS = [
  {
    score: "4/4",
    tone: "green",
    title: "Full marks.",
    body: "One row per question, with the score on the right.",
  },
  {
    score: "1/3",
    tone: "red",
    title: "Marks lost.",
    body: "Tap the row and it opens in place to say why.",
  },
];

export function MarksSection() {
  return (
    <section className="meanings">
      <div className="shell">
        <div className="meaning-grid">
          {MEANINGS.map((m, i) => (
            <Reveal key={m.title} className="meaning-card" delay={i * 80}>
              <span className={`meaning-card__score hand is-${m.tone}`}>{m.score}</span>
              <h3>{m.title}</h3>
              <p>{m.body}</p>
            </Reveal>
          ))}
          <Reveal className="meaning-card meaning-card--untouched" delay={160}>
            <span className="meaning-card__square" aria-hidden />
            <h3>Your page, untouched</h3>
            <p>Nothing is drawn over your writing, ever.</p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

const FAQ = [
  {
    q: "What counts as a corrected page?",
    a: "One page that you pressed Mark on and that came back marked. Pages you only write on are free.",
  },
  {
    q: "What if marking fails?",
    a: "You see one calm line: that did not work and nothing was charged. Press Try again. A credit is taken only when a page comes back marked.",
  },
  {
    q: "When do my credits come back?",
    a: "At 00:00 in your own time zone. Unused credits do not carry over, and the countdown is shown before you spend the last one.",
  },
  {
    q: "Who can see my pages?",
    a: "Only you. Your pages are yours, and the rail never draws on them.",
  },
  {
    q: "Which papers can I choose?",
    a: "Cambridge IGCSE Chemistry 0620, Biology 0610 and Physics 0625. Extended papers only: Paper 2, Paper 4 and Paper 6, every session, every year and every variant.",
  },
  {
    q: "What if my answer is right but worded another way?",
    a: "The row says differs from the mark scheme, in indigo rather than red. It shows your answer beside what the scheme says, and never calls your chemistry wrong.",
  },
];

export function QuestionsSection() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="questions" className="questions">
      <div className="shell questions__inner">
        <Reveal className="questions__head">
          <p className="ink-label">questions</p>
          <h2 className="section-title">Before you start</h2>
        </Reveal>
        <div className="faq">
          {FAQ.map((item, i) => {
            const isOpen = open === i;
            return (
              <div key={item.q} className={`faq__item ${isOpen ? "is-open" : ""}`}>
                <button
                  type="button"
                  className="faq__button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen(isOpen ? null : i)}
                >
                  <span>{item.q}</span>
                  <span className="faq__icon">
                    <PlusMinus open={isOpen} />
                  </span>
                </button>
                <div className="faq__answer" hidden={!isOpen}>
                  <p>{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PapersSection() {
  const [filter, setFilter] = useState<"all" | string>("all");
  const router = useRouter();
  const { user } = useStore();

  const featured = PAPERS.filter(
    (p) => p.sessionLabel === "May/June 2026" && (p.paper === 4 || (p.paper === 6 && p.subjectId === "chemistry")),
  );
  const cards = featured.filter((p) => filter === "all" || p.subjectId === filter);

  const open = () => {
    if (!user) router.push("/signin?next=/papers");
    else router.push("/papers");
  };

  return (
    <section id="papers" className="papers">
      <div className="shell">
        <Reveal className="papers__head">
          <p className="ink-label">choose your paper</p>
          <h2 className="section-title">Real Cambridge IGCSE past papers, one page at a time.</h2>
        </Reveal>

        <Reveal className="paper-filters" delay={80}>
          {[
            { id: "all", label: "All" },
            ...SUBJECTS.map((s) => ({ id: s.id, label: s.name })),
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-btn ${filter === f.id ? "is-active" : ""}`}
              onClick={() => setFilter(f.id as typeof filter)}
            >
              {f.label}
            </button>
          ))}
        </Reveal>

        <div className="paper-cards">
          {cards.map((p, i) => (
            <Reveal key={p.id} delay={i * 80}>
              <button type="button" className="paper-card" onClick={open}>
                <span className="paper-card__kicker">{paperLabel(p)}</span>
                <span className="paper-card__title">
                  {p.code} · {p.sessionLabel}
                </span>
                <span className="paper-card__foot">
                  <span className="chip chip-mint">{p.pages} pages</span>
                  <span className="small muted">up to {p.credits} credits</span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>

        <Reveal className="papers__note" delay={120}>
          Cambridge IGCSE past papers, Chemistry, Biology and Physics only. Extended papers only: Paper 2, Paper 4
          and Paper 6. Four of the whole set are shown; the choosing screen lists every paper.
        </Reveal>
      </div>
    </section>
  );
}

export function Closing() {
  const { user } = useStore();
  const [ref, inView] = useInView<HTMLDivElement>({ threshold: 0.3 });
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setPulse(true), 700);
    return () => clearTimeout(t);
  }, [inView]);

  return (
    <section className="closing">
      <div className="shell">
        <div className="closing__block" ref={ref}>
          <div className="closing__copy">
            <p className={`closing__title hand ${inView ? "is-written" : ""}`}>Your turn.</p>
            <p className="closing__lede">Five free pages are waiting for you today.</p>
          </div>
          <Link
            href={user ? "/papers" : "/signin"}
            className={`btn btn-white btn-lg closing__cta ${pulse ? "is-pulsed" : ""}`}
          >
            <GoogleG size={19} />
            Continue with Google
          </Link>
        </div>

        <footer className="site-footer">
          <Link href="/" aria-label="y-Paper home">
            <Logo height={30} />
          </Link>
          <nav className="site-footer__links" aria-label="Footer">
            <a href="#questions">Questions</a>
            <span aria-hidden>·</span>
            <Link href="/terms#account">Privacy</Link>
            <span aria-hidden>·</span>
            <Link href="/terms">Terms</Link>
            <span aria-hidden>·</span>
            <a href="mailto:hello@y-paper.app">Contact</a>
          </nav>
          <p className="small muted site-footer__note">
            Your pages are yours. Only you can see them. Past papers and mark schemes are hosted by{" "}
            <a href="https://www.physicsandmathstutor.com" target="_blank" rel="noopener noreferrer">
              Physics &amp; Maths Tutor
            </a>{" "}
            and remain their copyright and Cambridge International&rsquo;s.
          </p>
        </footer>
      </div>
    </section>
  );
}
