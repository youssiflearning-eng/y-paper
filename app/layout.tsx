import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import { PRODUCT_NAME } from '@/lib/brand';
import { SessionBridge } from '@/components/SessionBridge';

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
  themeColor: '#fdf8f8',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={gochi.variable}>
      <body>
        <SessionBridge />
        {children}
      </body>
    </html>
  );
}
