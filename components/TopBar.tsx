'use client';

import { useEffect, useRef, useState } from 'react';
import { Wordmark } from './Wordmark';

export interface BarUser {
  name?: string | null;
  email?: string | null;
}

interface Props {
  user?: BarUser | null;
  /** Shown instead of the wordmark on small screens (the paper's component code). */
  code?: string;
  signOutAction?: () => void | Promise<void>;
  settingsHref?: string;
}

/**
 * The bar: 48px, the wordmark on the left, the avatar on the right, and nothing
 * else. There is no search, no switcher and no alerts.
 */
export function TopBar({ user, code, signOutAction, settingsHref = '/settings' }: Props) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const initials = (user?.name || user?.email || '?')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="bar">
      {code ? (
        <span className="bar__code" title={code}>
          {code}
        </span>
      ) : (
        <a href="/" aria-label="y-Paper home">
          <Wordmark />
        </a>
      )}

      <div className="bar__right" ref={menuRef}>
        {user ? (
          <>
            <button
              type="button"
              className="avatar"
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label="Account menu"
              onClick={() => setOpen((v) => !v)}
            >
              {initials || '?'}
            </button>
            {open ? (
              <div className="menu" role="menu">
                <a className="menu__item" role="menuitem" href={settingsHref}>
                  Settings
                </a>
                <div className="menu__sep" />
                <form
                  action={async () => {
                    setOpen(false);
                    await signOutAction?.();
                  }}
                >
                  <button className="menu__item" type="submit" role="menuitem">
                    Sign out
                  </button>
                </form>
              </div>
            ) : null}
          </>
        ) : null}
      </div>
    </header>
  );
}
