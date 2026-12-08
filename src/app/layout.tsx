import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/caveat";
import "./globals.css";
import { site } from "@/content";

export const metadata: Metadata = {
  title: {
    default: site.title,
    template: `%s · ${site.name}`,
  },
  description: site.description,
};

export const viewport: Viewport = {
  themeColor: "#5d022a",
};

const noJsStyles = [
  ".sweep{background-size:100% 100%}",
  ".pen path{stroke-dashoffset:0}",
  ".grinder__sheet{transform:translateY(var(--feed-rest))}",
  ".grinder__strip{opacity:1;transform:none}",
].join("");

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-white text-burgundy">
        {children}
        <noscript>
          <style dangerouslySetInnerHTML={{ __html: noJsStyles }} />
        </noscript>
      </body>
    </html>
  );
}
