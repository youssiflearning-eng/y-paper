import Link from "next/link";
import type { ReactNode } from "react";
import { footer, header, site } from "@/content";
import { Logo } from "@/components/ui/Logo";

export function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-blush-border">
        <div className="wrap flex min-h-16 items-center justify-between gap-4">
          <Link href="/" aria-label={`${site.name} home`}><Logo /></Link>
          <Link href={header.appLink.href} className="btn btn-primary btn-sm">{header.appLink.label}</Link>
        </div>
      </header>
      <main className="wrap min-h-[70vh] py-12 sm:py-16">{children}</main>
      <footer className="border-t border-blush-border py-6">
        <div className="wrap flex flex-wrap items-center justify-between gap-4 text-sm text-burgundy/70">
          <span>{site.copyright}</span>
          <nav aria-label="Legal links" className="flex gap-5">{footer.links.map((item) => <Link key={item.href} href={item.href} className="hover:text-burgundy">{item.label}</Link>)}</nav>
        </div>
      </footer>
    </div>
  );
}
