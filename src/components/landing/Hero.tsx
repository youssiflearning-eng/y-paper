"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { GoogleG } from "../icons";
import { Logo } from "../Logo";
import { HERO_RESULT, SamplePaper, SampleRail } from "../sample";
import { useStore } from "@/lib/store";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#papers", label: "Papers" },
  { href: "#credits", label: "Credits" },
  { href: "#questions", label: "Questions" },
];

export function SiteTopBar() {
  const [shrunk, setShrunk] = useState(false);
  const [hidden, setHidden] = useState(false);
  const { user } = useStore();

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setShrunk(y > 24);
      // on a phone the bar leaves on the way down and comes back on the way up
      if (window.innerWidth <= 900) {
        if (y > 96 && y > last + 4) setHidden(true);
        else if (y < last - 4 || y < 64) setHidden(false);
      } else {
        setHidden(false);
      }
      last = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`site-bar ${shrunk ? "is-shrunk" : ""} ${hidden ? "is-hidden" : ""}`}>
      <div className="shell site-bar__inner">
        <Link href="/" className="site-bar__logo" aria-label="y-Paper home">
          <Logo height={32} priority />
        </Link>
        <nav className="site-bar__links" aria-label="Sections">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="site-bar__link">
              {l.label}
            </a>
          ))}
        </nav>
        <div className="site-bar__actions">
          {user ? (
            <Link href="/dashboard" className="btn btn-solid">
              Dashboard
            </Link>
          ) : (
            <>
              <Link href="/signin" className="site-bar__signin">
                Sign in
              </Link>
              <Link href="/signin" className="btn btn-solid">
                Start free
              </Link>
            </>
          )}
        </div>
        <Link href={user ? "/dashboard" : "/signin"} className="btn btn-solid btn-sm site-bar__phone-cta">
          {user ? "Dashboard" : "Start free"}
        </Link>
      </div>
    </header>
  );
}

function useHeroTimeline() {
  const [live, setLive] = useState(false);
  const [openRow, setOpenRow] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  const play = () => {
    clear();
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setLive(true);
      setOpenRow(2);
      return;
    }
    setLive(false);
    setOpenRow(null);
    requestAnimationFrame(() => requestAnimationFrame(() => setLive(true)));
    timers.current.push(setTimeout(() => setOpenRow(2), 2600));
  };

  useEffect(() => {
    play();
    return clear;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { live, openRow, play };
}

export function Hero() {
  const { live, openRow, play } = useHeroTimeline();
  const { user } = useStore();

  return (
    <section className={`hero ${live ? "is-live" : ""}`}>
      <div className="shell hero__grid">
        <div className="hero__copy">
          <p className="eyebrow hero__eyebrow ink-write is-written">for students who write it out</p>

          <h1 className="hero__title">
            <span className="hero__line" style={{ ["--i" as string]: 0 }}>
              Write it on paper.
            </span>
            <span className="hero__line" style={{ ["--i" as string]: 1 }}>
              Get it{" "}
              <span className="hero__mark">
                marked
                <svg className="hero__stroke" viewBox="0 0 240 16" preserveAspectRatio="none" aria-hidden>
                  <path d="M3 11.2C49 5.6 122 3.4 236 8.1" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>{" "}
              like
            </span>
            <span className="hero__line" style={{ ["--i" as string]: 2 }}>
              an examiner would.
            </span>
          </h1>

          <p className="hero__lede">
            Pick a past paper, write your answers by hand on your phone, and get every line marked with the
            reason a mark was lost.
          </p>

          <div className="hero__actions">
            <Link href={user ? "/papers" : "/signin"} className="btn btn-white btn-lg hero__google">
              {user ? "Choose a paper" : <><GoogleG size={19} /> Continue with Google</>}
            </Link>
            <a href="#marked" className="btn btn-outline btn-lg">
              See a marked page
            </a>
          </div>

          <div className="hero__facts">
            <span>5 free pages every day</span>
            <span>1 credit per corrected page</span>
            <span>No card needed</span>
          </div>
        </div>

        <div className="hero__demo" onMouseEnter={play} role="group" aria-label="A page being marked">
          <div className="hero__paper">
            <SamplePaper />
          </div>
          <div className="hero__rail">
            <SampleRail result={HERO_RESULT} openNumber={openRow} />
          </div>
        </div>
      </div>
    </section>
  );
}

/** On a phone the main button follows the student until the credits block. */
export function MobileCta() {
  const { user } = useStore();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      if (window.innerWidth > 900) {
        setVisible(false);
        return;
      }
      const credits = document.getElementById("credits");
      const creditsTop = credits ? credits.getBoundingClientRect().top : Infinity;
      setVisible(window.scrollY > window.innerHeight * 0.75 && creditsTop > window.innerHeight * 0.5);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <div className={`mobile-cta ${visible ? "is-on" : ""}`} aria-hidden={!visible}>
      <Link href={user ? "/papers" : "/signin"} className="btn btn-solid btn-lg">
        {user ? "Choose a paper" : "Continue with Google"}
      </Link>
      <p>5 free pages every day · no card needed</p>
    </div>
  );
}
