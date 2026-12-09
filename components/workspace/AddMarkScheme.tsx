'use client';

import { useRef, useState } from 'react';
import { extractPdfTextFromBlob } from './pdf';
import { savePaper, uploadPaperFile, type PaperMeta } from '@/lib/firebase/store';

interface Props {
  uid: string;
  paperId: string;
  paper: PaperMeta;
  onSaved: (paper: PaperMeta) => void;
}

/**
 * Add the mark scheme to a paper that was opened without one.
 *
 * A paper cannot be marked without a mark scheme: the model is never asked to
 * invent the answers. So the student can bring the mark scheme later, and the
 * paper becomes markable the moment it arrives.
 */
export function AddMarkScheme({ uid, paperId, paper, onSaved }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      await uploadPaperFile(uid, paperId, file, 'mark-scheme');
      const blob = new Blob([await file.arrayBuffer()], { type: 'application/pdf' });
      const markSchemeText = await extractPdfTextFromBlob(blob);
      const next: PaperMeta = {
        ...paper,
        markSchemeText,
        markSchemeVersion: paper.markSchemeVersion + 1,
      };
      await savePaper(uid, paperId, next);
      onSaved(next);
    } catch (cause) {
      console.error('[mark scheme] the file could not be saved:', cause);
      setError('The mark scheme could not be saved. Please try again.');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="ws__scheme">
      <p className="ws__scheme-text">
        This paper has no mark scheme yet, so it cannot be marked. Add the mark scheme and the
        marks will follow it exactly.
      </p>
      <label className="btn btn--ghost" htmlFor="addMarkScheme">
        {busy ? 'Saving the mark scheme…' : 'Add the mark scheme'}
      </label>
      <input
        id="addMarkScheme"
        ref={inputRef}
        className="ws__scheme-file"
        type="file"
        accept="application/pdf,.pdf"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void onFile(file);
        }}
      />
      {error ? <p className="notice notice--err">{error}</p> : null}
    </div>
  );
}
