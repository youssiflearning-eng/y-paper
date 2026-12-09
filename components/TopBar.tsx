'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { signOutOfFirebase } from '@/lib/firebase/client';

interface Props {
  user: { name: string | null; email: string | null };
  /** The paper's code, shown instead of the wordmark on a small screen. */
  code?: string;
}

/**
 * The bar: the wordmark on the left, the account on the right. Nothing else.
 */
export function TopBar({ user, code }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const initials = (user.name || user.email || '?').trim().slice(0, 1).toUpperCase();

  return (
    <header className="bar">
      <span className="bar__brand">
        {code ? <span className="bar__code">{code}</span> : <Wordmark size={26} />}
      </span>

      <div className="bar__right">
        <button
          type="button"
          className="avatar"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Account"
          onClick={() => setOpen((v) => !v)}
        >
          {initials}
        </button>
        {open ? (
          <div className="menu" role="menu">
            <span className="menu__who">{user.name || user.email || 'Signed in'}</span>
            <button
              type="button"
              className="menu__item"
              role="menuitem"
              onClick={() => {
                router.push('/settings');
                setOpen(false);
              }}
            >
              Settings
            </button>
            <div className="menu__sep" />
            <button
              type="button"
              className="menu__item"
              role="menuitem"
              disabled={leaving}
              onClick={async () => {
                setLeaving(true);
                await signOutOfFirebase();
                router.push('/');
                router.refresh();
              }}
            >
              {leaving ? 'Signing out…' : 'Sign out'}
            </button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
