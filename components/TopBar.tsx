'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { signOutOfFirebase } from '@/lib/firebase/client';
import { GridIcon, SettingsIcon, SignOutIcon, ChevronDownIcon } from '@/components/ui/Icons';
import { CreditsChip } from '@/components/CreditsChip';

interface Props {
  user: { name: string | null; email: string | null; picture?: string | null };
  /** The paper's code, shown in place of the page links in the reader. */
  code?: string;
  active?: 'dashboard' | 'papers' | 'settings';
}

/**
 * The bar inside the product.
 *
 * The wordmark on the left, the three places a student can be in the middle,
 * and the account on the right. It is the same bar on every page, so moving
 * around never redraws the chrome.
 */
export function TopBar({ user, code, active }: Props) {
  const router = useRouter();
  void router;
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const holder = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onClick = (event: MouseEvent) => {
      if (!holder.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  const initial = (user.name || user.email || '?').trim().slice(0, 1).toUpperCase();

  return (
    <header className="bar">
      <div className="bar__brand">
        <Link href="/dashboard" aria-label="y-Paper, the dashboard">
          <Wordmark size={24} />
        </Link>
        {code ? <span className="bar__code">{code}</span> : null}
      </div>

      <nav className="bar__links" aria-label="The app">
        <Link
          className="bar__link"
          href="/dashboard"
          aria-current={active === 'dashboard' ? 'page' : undefined}
        >
          Dashboard
        </Link>
        <Link
          className="bar__link"
          href="/papers"
          aria-current={active === 'papers' ? 'page' : undefined}
        >
          Papers
        </Link>
        <Link
          className="bar__link"
          href="/settings"
          aria-current={active === 'settings' ? 'page' : undefined}
        >
          Settings
        </Link>
      </nav>

      <div className="bar__right" ref={holder}>
        <CreditsChip />
        <button
          type="button"
          className="avatar"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Your account"
          onClick={() => setOpen((v) => !v)}
        >
          {user.picture ? (
            // the Google picture is already the student's own likeness
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.picture} alt="" referrerPolicy="no-referrer" />
          ) : (
            initial
          )}
          <ChevronDownIcon size={12} />
        </button>

        {open ? (
          <div className="menu" role="menu">
            <span className="menu__who">{user.name || user.email || 'Signed in'}</span>
            <Link className="menu__item" role="menuitem" href="/dashboard">
              <span aria-hidden="true" style={{ display: 'inline-flex' }}>
                <GridIcon size={15} />
              </span>
              Dashboard
            </Link>
            <Link className="menu__item" role="menuitem" href="/settings">
              <span aria-hidden="true" style={{ display: 'inline-flex' }}>
                <SettingsIcon size={15} />
              </span>
              Settings
            </Link>
            <div className="menu__sep" />
            <button
              type="button"
              className="menu__item menu__item--danger"
              role="menuitem"
              disabled={leaving}
              onClick={async () => {
                setLeaving(true);
                await signOutOfFirebase();
                window.location.assign('/');
              }}
            >
              <span aria-hidden="true" style={{ display: 'inline-flex' }}>
                <SignOutIcon size={15} />
              </span>
              {leaving ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
