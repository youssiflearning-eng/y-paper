import { PRODUCT_NAME } from '@/lib/brand';

/**
 * The wordmark: the logo, exactly as it was drawn.
 *
 * It is an image, not type, so it is the same mark everywhere — the bar, the
 * landing page and the manifest.
 */
export function Wordmark({ size = 42 }: { size?: number }) {
  return (
    <span className="wordmark">
      <img
        src="/brand/wordmark.png"
        alt={PRODUCT_NAME}
        height={size}
        width={Math.round((size * 720) / 284)}
      />
    </span>
  );
}
