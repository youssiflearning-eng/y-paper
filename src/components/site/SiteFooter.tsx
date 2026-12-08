import Link from "next/link";
import { footer, site } from "@/content";
import { Logo } from "@/components/ui/Logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-blush-border bg-white">
      <div className="wrap flex flex-col items-start justify-between gap-8 py-10 sm:flex-row sm:items-center">
        <div>
          <Logo />
          <p className="mt-3 font-hand text-xl text-burgundy/80">
            {site.tagline}
          </p>
          <p className="mt-2 text-sm text-burgundy/70">{site.copyright}</p>
        </div>

        <nav aria-label="Footer">
          <ul className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm font-medium">
            {footer.links.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="rounded-md px-1 py-1.5 text-burgundy/70 transition-colors hover:text-burgundy"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
