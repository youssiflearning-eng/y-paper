import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/caveat";
import "./globals.css";
import "./v3.css";
import { AppSettings } from "@/components/settings/AppSettings";
import { ServiceWorker } from "@/components/ui/ServiceWorker";
import { site } from "@/content";

export const metadata: Metadata = {
  metadataBase: new URL("https://y-paper.vercel.app"),
  title: {
    default: site.title,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#5d022a",
};

const noJsStyles = [
  ".scroll-reveal{opacity:1;transform:none}",
  ".answer-sweep::before{transform:scaleX(1) rotate(-1deg);animation:none}",
  ".answer-write__text{clip-path:none;animation:none}",
  ".answer-pencil{display:none}",
].join("");

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh text-burgundy">
        <AppSettings>{children}<ServiceWorker /></AppSettings>
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: noJsStyles }} />
        </noscript>
      </body>
    </html>
  );
}
