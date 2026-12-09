'use client';

import { useEffect, useState } from 'react';
import type { QuotaState } from '@/lib/quota';
import { CloseIcon } from '@/components/ui/Icons';

interface Props {
  quota: QuotaState | null;
  onOpenBlocked?: () => void;
}

/**
 * The pages-left chip.
 *
 * It is derived from the last server response, never from a local counter, and
 * it is refetched when the tab regains focus and when the window rolls over.
 * When the five are gone it says so in words and offers the time the next one
 * comes back — it never silently disables a button.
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

  if (!quota) return null;

  const blocked = quota.remaining <= 0;
  const label = blocked ? 'No pages left' : `${quota.remaining} of ${quota.limit} pages`;

  return (
    <>
      <button
        type="button"
        className={`quota${blocked ? ' quota--low' : ''}`}
        onClick={() => {
          setOpen(true);
          if (blocked) onOpenBlocked?.();
        }}
        aria-label={
          blocked
            ? `No pages left today, the next one is available at ${nextAt(quota)}`
            : `${quota.remaining} of ${quota.limit} pages left today`
        }
      >
        <i aria-hidden="true">
          {Array.from({ length: quota.limit }, (_, index) => (
            <b key={index} data-on={index < quota.remaining} />
          ))}
        </i>
        {label}
      </button>

      {open ? (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div
            className="sheet-modal"
            role="dialog"
            aria-modal="true"
            aria-label="The daily limit"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-modal__head">
              <h2>{blocked ? 'That is all five for today.' : 'Five pages a day.'}</h2>
              <button
                type="button"
                className="tool tool--icon"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                <CloseIcon size={15} />
              </button>
            </div>
            <p>
              {blocked
                ? `You have marked ${quota.used} of ${quota.limit} pages. The next one comes back at ${nextAt(quota)} — in ${countdown(quota)}.`
                : `You have marked ${quota.used} of ${quota.limit} pages. Each page comes back 24 hours after you use it, and a page that fails to mark is given straight back.`}
            </p>
            <div className="meter" aria-hidden="true">
              {Array.from({ length: quota.limit }, (_, index) => (
                <i key={index} data-on={index < quota.remaining} />
              ))}
            </div>
            <button
              type="button"
              className="btn btn--ink btn--block"
              onClick={() => setOpen(false)}
              style={{ marginTop: 18 }}
            >
              Got it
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
