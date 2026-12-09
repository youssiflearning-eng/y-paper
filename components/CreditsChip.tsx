'use client';

import { useCallback, useEffect, useState } from 'react';
import type { QuotaState } from '@/lib/quota';
import { CloseIcon } from '@/components/ui/Icons';

/**
 * The credits, in the bar.
 *
 * A student should never have to open a page to find out whether he can mark
 * one. The chip reads the server, says how many of the five are left as five
 * literal dots and a number, and on click explains the one thing that is easy
 * to get wrong: this is a rolling window, so the pages come back one at a
 * time, each twenty-four hours after it was spent.
 *
 * It refetches when the tab is looked at again, and it never counts down on
 * its own — the server is the only thing that knows.
 */
export function CreditsChip() {
  const [quota, setQuota] = useState<QuotaState | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/quota', { cache: 'no-store' });
      if (!response.ok) {
        setFailed(true);
        return;
      }
      // the endpoint answers with the quota itself, not a wrapper
      const data = (await response.json()) as QuotaState & { error?: string };
      if (typeof data?.remaining === 'number') setQuota(data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // the tab coming back is the only reliable moment a quota can have changed
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // nothing to say yet, and nothing to lie about
  if (!quota) {
    return failed ? null : <span className="credits credits--quiet" aria-hidden="true" />;
  }

  const blocked = quota.remaining <= 0;

  return (
    <>
      <button
        type="button"
        className={`credits${blocked ? ' credits--out' : ''}`}
        onClick={() => {
          setOpen(true);
          void load();
        }}
        aria-label={`${quota.remaining} of ${quota.limit} credits left`}
      >
        <span className="credits__dots" aria-hidden="true">
          {Array.from({ length: quota.limit }, (_, index) => (
            <b key={index} data-on={index < quota.remaining} />
          ))}
        </span>
        <span className="credits__count">
          <b>{quota.remaining}</b>
          <span>/{quota.limit} credits</span>
        </span>
      </button>

      {open ? (
        <div className="sheet-backdrop" onClick={() => setOpen(false)}>
          <div
            className="sheet-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Your credits"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sheet-modal__head">
              <h2>
                {blocked ? 'You have spent all five.' : `${quota.remaining} of ${quota.limit} left.`}
              </h2>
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
              Every account gets five credits. A page costs one when it is marked, and a page
              that fails to mark costs nothing.
            </p>
            <p>
              This is a rolling twenty-four hours, not a midnight reset: a credit comes back
              exactly twenty-four hours after it was spent, so the five fill up one at a time.
              {quota.resets_at
                ? ` The next one is back at ${nextAt(quota)}.`
                : ' Keep marking and they keep returning.'}
            </p>

            <div className="credits__track" aria-hidden="true">
              {quota.limit - quota.remaining > 0 ? (
                <i style={{ width: `${((quota.limit - quota.remaining) / quota.limit) * 100}%` }} />
              ) : null}
            </div>
            <p className="hint">
              {quota.limit - quota.remaining} spent · {quota.remaining} available
            </p>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** The moment the next credit returns, in the student's own clock. */
function nextAt(quota: QuotaState): string {
  if (!quota.resets_at) return 'a time we could not read';
  const at = new Date(quota.resets_at);
  if (Number.isNaN(at.getTime())) return 'a time we could not read';
  return at.toLocaleString(undefined, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
