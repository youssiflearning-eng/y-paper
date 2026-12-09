import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import './play.css';
import { PRODUCT_NAME } from '@/lib/brand';
import { SessionBridge } from '@/components/SessionBridge';

/**
 * The type.
 *
 *   Bricolage Grotesque — the voice. A variable grotesque with a real optical
 *     size axis: it gets tighter and more characterful as it gets bigger, which
 *     is what makes a 90px headline look drawn rather than scaled. Playful,
 *     slightly odd, and not the face every other product uses.
 *   Caveat — the hand. The underline under a word, the margin note, the
 *     circled score. It is the one thing on the page that looks like a person.
 *   Inter — the interface face, for the small type that has to be read rather
 *     than looked at.
 *
 * All three are served from our own origin, so no student waits on a font host.
 */
const display = localFont({
  src: './fonts/bricolage-latin-var-wght.woff2',
  variable: '--font-display',
  display: 'swap',
  weight: '200 800',
  fallback: ['system-ui', 'sans-serif'],
});

const hand = localFont({
  src: './fonts/caveat-latin-var-wght.woff2',
  variable: '--font-hand',
  display: 'swap',
  weight: '400 700',
  fallback: ['cursive'],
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
    <html lang="en" className={`${sans.variable} ${display.variable} ${hand.variable}`}>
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
