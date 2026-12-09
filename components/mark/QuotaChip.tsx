'use client';

import { useEffect, useState } from 'react';
import type { QuotaState } from '@/lib/quota';

interface Props {
  quota: QuotaState | null;
  onOpenBlocked?: () => void;
}

/**
 * The chip.
 *
 * It is derived from the last server response, never from a local counter, and
 * it is refetched when the tab regains focus and when the window rolls over.
 */
export function QuotaChip({ quota, onOpenBlocked }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!quota) {
    // Offline or unknown: the chip shows nothing rather than a guess, and the
    // server decides.
    return null;
  }

  const blocked = quota.remaining <= 0;
  const label = blocked
    ? `No pages left today · ${quota.used} of ${quota.limit} used`
    : `${quota.remaining} of ${quota.limit} pages left today`;

  return (
    <>
      <button
        type="button"
        className={`quota${blocked ? ' quota--low' : ''}`}
        onClick={() => (blocked ? (setOpen(true), onOpenBlocked?.()) : undefined)}
        aria-label={blocked ? `No pages left today, next at ${nextAt(quota)}` : label}
      >
        {label}
      </button>

      {open && blocked ? (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Daily limit"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 style={{ margin: '0 0 8px', fontSize: 17 }}>You have marked {quota.used} pages today.</h2>
            <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 14 }}>
              The next one is available at {nextAt(quota)}, in {countdown(quota)}.
            </p>
            <button type="button" className="btn" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function nextAt(quota: QuotaState): string {
  if (!quota.resets_at) return 'later';
  return new Date(quota.resets_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function countdown(quota: QuotaState): string {
  if (!quota.resets_at) return 'a while';
  const ms = new Date(quota.resets_at).getTime() - Date.now();
  if (ms <= 0) return 'a moment';
  const totalMinutes = Math.round(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  return `${hours} hour${hours === 1 ? '' : 's'}${minutes ? ` ${minutes} minute${minutes === 1 ? '' : 's'}` : ''}`;
}
