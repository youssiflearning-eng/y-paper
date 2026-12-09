import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/caveat";
import "./globals.css";
import "./rail.css";
import "./landing.css";
import "./app.css";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  metadataBase: new URL("https://y-paper.vercel.app"),
  title: {
    default: "y-Paper — Write it on paper. Get it marked like an examiner would.",
    template: "%s · y-Paper",
  },
  description:
    "Pick a Cambridge IGCSE past paper, write your answers by hand on your phone, and get every line marked with the reason a mark was lost. Chemistry 0620, Biology 0610 and Physics 0625, extended papers 2, 4 and 6.",
  applicationName: "y-Paper",
  keywords: ["IGCSE", "Cambridge", "past papers", "0620", "0610", "0625", "marking", "handwriting"],
  openGraph: {
    title: "y-Paper — Write it on paper. Get it marked like an examiner would.",
    description:
      "Pick a past paper, write your answers by hand on your phone, and get every line marked with the reason a mark was lost.",
    type: "website",
    images: ["/brand/logo-indigo.png"],
  },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
};

export const viewport: Viewport = {
  themeColor: "#170C79",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <StoreProvider>{children}</StoreProvider>
      </body>
    </html>
  );
}
