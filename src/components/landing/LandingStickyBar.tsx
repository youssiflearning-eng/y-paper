"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { SignInButton } from "@/components/auth/SignInButton";
import { Logo } from "@/components/ui/Logo";
import { home, site } from "@/content";

/** Reappears as a clear, edge-lit glass bar after the visitor scrolls down. */
export function LandingStickyBar() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY > 110);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  return (
    <header className={`landing-sticky-bar${visible ? " landing-sticky-bar--visible" : ""}`} aria-hidden={!visible} inert={!visible}>
      <Link href="/" aria-label={`${site.name} home`} className="landing-brand"><Logo className="w-28" /></Link>
      <nav className="landing-sticky-nav" aria-label="Landing page sections"><a href="#features">{home.featuresLink}</a></nav>
      <SignInButton />
    </header>
  );
}
