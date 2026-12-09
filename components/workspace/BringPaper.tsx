'use client';

import { useState } from 'react';
import { extractPdfTextFromBlob } from './pdf';
import { savePaper, uploadPaperFile } from '@/lib/firebase/store';

interface Props {
  uid: string;
  paperId: string;
  code: string;
  year: number;
  session: string;
  component: string;
  title: string;
  onDone: () => void;
}

/**
 * Bring the paper.
 *
 * The student supplies his own question paper. The file goes into his own
 * private space in Cloud Storage and the rules make sure nobody else can read
 * it. Nothing is downloaded from anywhere.
 *
 * The mark scheme can wait: the paper is written on and kept straight away,
 * and the mark scheme can be added afterwards, in the paper itself.
 */
export function BringPaper({
  uid,
  paperId,
  code,
  year,
  session,
  component,
  title,
  onDone,
}: Props) {
  const [question, setQuestion] = useState<File | null>(null);
  const [markScheme, setMarkScheme] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!question) return;
    setBusy(true);
    setError(null);
    try {
      const sourcePath = await uploadPaperFile(uid, paperId, question, 'source');

      let markSchemeText: string | null = null;
      let markSchemeVersion = 0;
      if (markScheme) {
        await uploadPaperFile(uid, paperId, markScheme, 'mark-scheme');
        const blob = new Blob([await markScheme.arrayBuffer()], { type: 'application/pdf' });
        markSchemeText = await extractPdfTextFromBlob(blob);
        markSchemeVersion = 1;
      }

      await savePaper(uid, paperId, {
        code,
        year,
        session,
        component,
        title,
        sourcePath,
        markSchemeText,
        markSchemeVersion,
        pageCount: null,
      });

      onDone();
    } catch (cause) {
      console.error('[paper] the files could not be saved:', cause);
      setError('The files could not be saved. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="danger-zone" style={{ borderColor: 'var(--line)' }}>
      <div className="form-field">
        <label htmlFor="question">The question paper (PDF)</label>
        <input
          id="question"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => setQuestion(event.target.files?.[0] ?? null)}
        />
        <small>The paper you will write on. It stays in your own private space.</small>
      </div>

      <div className="form-field">
        <label htmlFor="markScheme">The mark scheme (PDF, optional for now)</label>
        <input
          id="markScheme"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => setMarkScheme(event.target.files?.[0] ?? null)}
        />
        <small>
          The mark scheme is law: a point is only credited when the answer satisfies it. You can
          add it later, in the paper, and the paper becomes markable then.
        </small>
      </div>

      {error ? <p className="notice notice--err">{error}</p> : null}

      <button
        type="button"
        className="btn btn--primary"
        onClick={submit}
        disabled={!question || busy}
      >
        {busy ? 'Opening the paper…' : 'Open this paper'}
      </button>
    </div>
  );
}
