"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { Logo } from "./Logo";
import { RimSurface } from "./Glass";

const NAV = [
  { href: "/dashboard", label: "Dashboard", tab: "Home" },
  { href: "/papers", label: "Choose a paper", tab: "Papers" },
  { href: "/marked", label: "My marked pages", tab: "Marked" },
  { href: "/credits", label: "Credits", tab: "Credits" },
];

export function Splash() {
  return (
    <div className="splash" aria-busy="true" aria-live="polite">
      <div className="splash__bar" />
      <div className="splash__inner">
        <Logo height={30} />
        <span className="splash__hint">Opening your desk</span>
      </div>
    </div>
  );
}

export function RequireUser({ children }: { children: React.ReactNode }) {
  const { ready, user } = useStore();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (ready && !user) {
      router.replace(`/signin?next=${encodeURIComponent(pathname)}`);
    }
  }, [ready, user, router, pathname]);

  if (!ready) return <Splash />;
  if (!user) return <Splash />;
  return <>{children}</>;
}

export function CreditPill({ credits }: { credits: number }) {
  return (
    <RimSurface className="credit-pill" style={{ borderRadius: 999 }}>
      <span className="dots dots--sm" aria-hidden>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`dot ${n <= credits ? "is-filled" : ""}`} />
        ))}
      </span>
      <span className="credit-pill__text">{credits} of 5 left today</span>
    </RimSurface>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, signOut, cloudError } = useStore();
  const active = NAV.find((n) => pathname === n.href || pathname.startsWith(`${n.href}/`))?.href ?? "/dashboard";

  return (
    <div className="app-shell">
      <aside className="side">
        <div className="side__logo">
          <Link href="/" aria-label="y-Paper home">
            <Logo height={30} />
          </Link>
        </div>
        <nav aria-label="Sections">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className={`side__item ${active === n.href ? "is-active" : ""}`}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="side__foot">
          <button type="button" className="side__user" onClick={signOut}>
            <span className="avatar">{user?.name?.[0] ?? "Y"}</span>
            <span>{user?.name ?? "Youssif"}</span>
          </button>
        </div>
      </aside>

      <main className="app-main" id="main">
        {cloudError && (
          <p className="cloud-note" role="status">
            This browser is working, but nothing is reaching your account yet. {cloudError}
          </p>
        )}
        {children}
      </main>

      <nav className="tabbar" aria-label="Sections">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={`tabbar__item ${active === n.href ? "is-active" : ""}`}>
            <span className="tabbar__icon" aria-hidden>
              {n.tab[0]}
            </span>
            {n.tab}
          </Link>
        ))}
      </nav>
    </div>
  );
}
