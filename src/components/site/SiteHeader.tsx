import Link from "next/link";
import { header, site } from "@/content";
import { Logo } from "@/components/ui/Logo";
import { SignInButton } from "@/components/auth/SignInButton";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-blush-border bg-white/95 backdrop-blur-sm">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
        <Link
          href="/"
          className="shrink-0 rounded-md"
          aria-label={`${site.name} home`}
        >
          <Logo />
        </Link>

        <nav
          aria-label="Sections"
          className="order-3 w-full overflow-x-auto md:order-2 md:w-auto"
        >
          <ul className="flex items-center gap-x-5 gap-y-1 text-sm font-medium whitespace-nowrap">
            {header.nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="inline-block rounded-md px-1 py-1.5 text-burgundy/70 transition-colors hover:text-burgundy"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="order-2 flex items-center gap-2 md:order-3">
          <Link href={header.appLink.href} className="btn btn-secondary btn-sm hidden md:inline-flex">
            {header.appLink.label}
          </Link>
          <SignInButton />
          <Link
            href={header.previewLink.href}
            className="btn btn-ghost hidden btn-sm sm:inline-flex"
          >
            {header.previewLink.label}
          </Link>
          <Link href={header.waitlistLink.href} className="btn btn-primary btn-sm">
            {header.waitlistLink.label}
          </Link>
        </div>
      </div>
    </header>
  );
}
