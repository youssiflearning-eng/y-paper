'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { deleteAccount } from '@/lib/firebase/store';
import { signOutOfFirebase } from '@/lib/firebase/client';

/**
 * One destructive action, and one sentence about what it deletes.
 */
export function DangerZone({ uid }: { uid: string }) {
  const router = useRouter();
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!armed) {
    return (
      <div className="danger-zone">
        <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>Delete my account and my papers</h2>
        <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 14 }}>
          This permanently deletes your account, your question papers, your mark schemes and every
          page you have marked.
        </p>
        <button type="button" className="btn btn--danger" onClick={() => setArmed(true)}>
          Delete my account and my papers
        </button>
      </div>
    );
  }

  return (
    <div className="danger-zone" style={{ borderColor: 'var(--danger)' }}>
      <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>Delete my account and my papers</h2>
      <p style={{ margin: '0 0 14px', fontSize: 14 }}>
        Are you sure? This permanently deletes your account, your question papers, your mark schemes
        and every page you have marked. It cannot be undone.
      </p>
      <div style={{ display: 'flex', gap: 8 }}>
        <button
          type="button"
          className="btn btn--danger"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await deleteAccount(uid);
              await signOutOfFirebase();
            } finally {
              router.push('/');
              router.refresh();
            }
          }}
        >
          {busy ? 'Deleting…' : 'Yes, delete everything'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setArmed(false)}>
          Keep my account
        </button>
      </div>
    </div>
  );
}
