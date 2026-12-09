import type { MetadataRoute } from 'next';
import { PRODUCT_NAME } from '@/lib/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: PRODUCT_NAME,
    short_name: PRODUCT_NAME,
    description: 'Mark a paper, page by page.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#14181a',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
