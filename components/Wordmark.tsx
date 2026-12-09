import { PRODUCT_NAME } from '@/lib/brand';

export function Wordmark({ size = 22 }: { size?: number }) {
  return (
    <span className="wordmark">
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <rect width="64" height="64" rx="14" fill="currentColor" opacity="0.08" />
        <path
          d="M18 44c6-3 9-8 11-15 2-7 6-11 12-12-3 5-5 9-5 14 0 8-4 13-11 15-3 1-6 0-7-2z"
          fill="#99E58B"
        />
        <circle cx="45" cy="19" r="5" fill="#5FD64A" />
      </svg>
      <span>{PRODUCT_NAME}</span>
    </span>
  );
}
