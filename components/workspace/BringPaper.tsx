'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { extractPdfTextFromBlob } from './pdf';

interface Props {
  code: string;
  year: number;
  session: string;
  component: string;
}

/**
 * Bring the paper.
 *
 * The student supplies the question paper and its mark scheme. Nothing is
 * downloaded from anywhere: the files go into a private store and every read
 * goes through a route that checks ownership.
 */
export function BringPaper({ code, year, session, component }: Props) {
  const router = useRouter();
  const [question, setQuestion] = useState<File | null>(null);
  const [markScheme, setMarkScheme] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (!question || !markScheme) return;
    setBusy(true);
    setError(null);
    try {
      const blob = new Blob([await markScheme.arrayBuffer()], { type: 'application/pdf' });
      const markSchemeText = await extractPdfTextFromBlob(blob);

      const form = new FormData();
      form.append('code', code);
      form.append('year', String(year));
      form.append('session', session);
      form.append('component', component);
      form.append('markSchemeText', markSchemeText);
      form.append('question', question, question.name);
      form.append('markScheme', markScheme, markScheme.name);

      const response = await fetch('/api/paper-file', { method: 'POST', body: form });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.detail || 'The files could not be saved.');
      }
      router.refresh();
    } catch (cause) {
      setError((cause as Error).message);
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
        <small>The paper you will write on. Up to 4 MB.</small>
      </div>

      <div className="form-field">
        <label htmlFor="markScheme">The mark scheme (PDF)</label>
        <input
          id="markScheme"
          type="file"
          accept="application/pdf,.pdf"
          onChange={(event) => setMarkScheme(event.target.files?.[0] ?? null)}
        />
        <small>
          The mark scheme is law: a point is only credited when the answer satisfies it, so Y-Paper
          AI needs it.
        </small>
      </div>

      {error ? <p className="notice notice--err">{error}</p> : null}

      <button
        type="button"
        className="btn btn--primary"
        onClick={submit}
        disabled={!question || !markScheme || busy}
      >
        {busy ? 'Opening the paper…' : 'Open this paper'}
      </button>
    </div>
  );
}
