import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { PRODUCT_NAME } from '@/lib/brand';
import { SessionBridge } from '@/components/SessionBridge';

/**
 * The type.
 *
 * Two faces, both modern and both served from our own origin so a student never
 * waits on a third-party font host:
 *
 *   Instrument Serif — the display face. High-contrast, editorial, and the one
 *     thing that makes a page look considered rather than generated.
 *   Inter — the interface face, with tabular figures where numbers matter.
 *
 * Gochi Hand stays: it is the student's own hand in the demonstration.
 */
const display = localFont({
  src: [
    { path: './fonts/instrument-serif-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/instrument-serif-latin-400-italic.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-serif',
  display: 'swap',
  fallback: ['Georgia', 'serif'],
});

const sans = localFont({
  src: [
    { path: './fonts/inter-latin-400-normal.woff2', weight: '400', style: 'normal' },
    { path: './fonts/inter-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './fonts/inter-latin-600-normal.woff2', weight: '600', style: 'normal' },
    { path: './fonts/inter-latin-700-normal.woff2', weight: '700', style: 'normal' },
  ],
  variable: '--font-sans',
  display: 'swap',
  fallback: ['system-ui', 'sans-serif'],
});

const gochi = localFont({
  src: './fonts/gochi-hand-latin-400-normal.woff2',
  variable: '--font-hand',
  display: 'swap',
  weight: '400',
  fallback: ['cursive'],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || 'http://localhost:3000'),
  title: {
    default: `${PRODUCT_NAME} · mark a paper, page by page`,
    template: `%s · ${PRODUCT_NAME}`,
  },
  description:
    'Write your answers straight on the question paper and get it marked page by page: ' +
    'Cambridge Biology, Chemistry and Physics, scored part by part, with the correction for every mark lost.',
  applicationName: PRODUCT_NAME,
  creator: PRODUCT_NAME,
  publisher: PRODUCT_NAME,
  openGraph: {
    title: `${PRODUCT_NAME} · mark a paper, page by page`,
    description:
      'Write your answers straight on the question paper and get it marked page by page: ' +
      'Cambridge Biology, Chemistry and Physics, scored part by part, with the correction for every mark lost.',
    type: 'website',
    siteName: PRODUCT_NAME,
  },
  twitter: {
    card: 'summary',
    title: `${PRODUCT_NAME} · mark a paper, page by page`,
    description:
      'Write your answers straight on the question paper and get it marked page by page: ' +
      'Cambridge Biology, Chemistry and Physics, scored part by part, with the correction for every mark lost.',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light',
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} ${gochi.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to the content
        </a>
        <SessionBridge />
        {children}
      </body>
    </html>
  );
}
