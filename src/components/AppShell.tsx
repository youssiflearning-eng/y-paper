"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { useStore } from "@/lib/store";
import { Logo } from "./Logo";
import { CreditsIcon, HomeIcon, MarkedIcon, PapersIcon } from "./icons";
import { RimSurface } from "./Glass";

const NAV = [
  { href: "/dashboard", label: "Dashboard", tab: "Home", Icon: HomeIcon },
  { href: "/papers", label: "Choose a paper", tab: "Papers", Icon: PapersIcon },
  { href: "/marked", label: "My marked pages", tab: "Marked", Icon: MarkedIcon },
  { href: "/credits", label: "Credits", tab: "Credits", Icon: CreditsIcon },
];

/** Only the account that runs the site can load /admin; the link appears for it alone. */
export function AdminLink() {
  const { isOwner } = useStore();
  if (!isOwner) return null;
  return (
    <Link href="/admin" className="side__item side__item--admin">
      Admin
    </Link>
  );
}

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

export function CreditPill({ credits, unlimited = false }: { credits: number; unlimited?: boolean }) {
  return (
    <RimSurface className="credit-pill" style={{ borderRadius: 999 }}>
      <span className="dots dots--sm" aria-hidden>
        {unlimited ? (
          <span className="dot is-filled" />
        ) : (
          [1, 2, 3, 4, 5].map((n) => <span key={n} className={`dot ${n <= credits ? "is-filled" : ""}`} />)
        )}
      </span>
      <span className="credit-pill__text">{unlimited ? "Unlimited · owner" : `${credits} of 5 left today`}</span>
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
              <n.Icon size={17} />
              {n.label}
            </Link>
          ))}
          <AdminLink />
        </nav>
        <div className="side__foot">
          <button type="button" className="side__user" onClick={signOut} title="Sign out">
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
              <n.Icon size={21} strokeWidth={active === n.href ? 2 : 1.7} />
            </span>
            {n.tab}
          </Link>
        ))}
      </nav>
    </div>
  );
}
