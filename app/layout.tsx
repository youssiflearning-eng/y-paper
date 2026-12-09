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
    'Choose a paper, write your answers on the page, and have it marked page by page.',
  applicationName: PRODUCT_NAME,
  creator: PRODUCT_NAME,
  publisher: PRODUCT_NAME,
  openGraph: {
    title: `${PRODUCT_NAME} · mark a paper, page by page`,
    description:
      'Choose a paper, write your answers on the page, and have it marked page by page.',
    type: 'website',
    siteName: PRODUCT_NAME,
  },
  twitter: {
    card: 'summary',
    title: `${PRODUCT_NAME} · mark a paper, page by page`,
    description:
      'Choose a paper, write your answers on the page, and have it marked page by page.',
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#101415' },
  ],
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
