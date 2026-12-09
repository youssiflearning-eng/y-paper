import type { MetadataRoute } from 'next';
import { PRODUCT_NAME } from '@/lib/brand';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: PRODUCT_NAME,
    short_name: PRODUCT_NAME,
    description: 'Mark a paper, page by page.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FEF0F0',
    theme_color: '#5D022A',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
