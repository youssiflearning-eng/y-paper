'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CODES,
  SESSIONS,
  SUBJECTS,
  YEARS,
  codeBySlug,
  componentTitle,
  paperPath,
  sessionName,
} from '@/lib/catalogue';
import type { SessionSlug, SubjectSlug } from '@/lib/catalogue';

interface Mine {
  code: string;
  year: number;
  session: string;
  component: string;
}

/**
 * Four steps on one screen: subject, year, session, paper.
 *
 * The student never has to answer a question about themselves, and never has to
 * type anything: four taps is faster than typing.
 */
export function PaperPicker({ mine }: { mine: Mine[] }) {
  const router = useRouter();
  const [subject, setSubject] = useState<SubjectSlug | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [session, setSession] = useState<SessionSlug | null>(null);

  const codes = useMemo(
    () => (subject ? CODES.filter((c) => c.subject === subject) : []),
    [subject],
  );

  const brought = useMemo(() => {
    const set = new Set<string>();
    for (const item of mine) {
      set.add(`${item.code}|${item.year}|${item.session}|${item.component}`);
    }
    return set;
  }, [mine]);

  const open = (code: string, component: string) => {
    if (!year || !session) return;
    router.push(paperPath({ code, year, session, component }));
  };

  return (
    <div className="steps">
      <section className="step">
        <div className="step__head">
          <span className="step__n">1</span>
          <span className="step__title">Subject</span>
          {subject ? <span className="step__hint">choose another</span> : null}
        </div>
        <div className="step__body">
          {SUBJECTS.map((item) => (
            <button
              key={item.slug}
              type="button"
              className="chip"
              aria-pressed={subject === item.slug}
              onClick={() => {
                setSubject(item.slug);
                setYear(null);
                setSession(null);
              }}
            >
              {item.name}
            </button>
          ))}
        </div>
      </section>

      <section className="step">
        <div className="step__head">
          <span className="step__n">2</span>
          <span className="step__title">Year</span>
          {subject ? null : <span className="step__hint">pick a subject first</span>}
        </div>
        <div className="step__body">
          {YEARS.map((item) => (
            <button
              key={item}
              type="button"
              className={`chip${subject ? '' : ' chip--quiet'}`}
              aria-pressed={year === item}
              disabled={!subject}
              onClick={() => {
                setYear(item);
                setSession(null);
              }}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      <section className="step">
        <div className="step__head">
          <span className="step__n">3</span>
          <span className="step__title">Session</span>
          {year ? null : <span className="step__hint">pick a year first</span>}
        </div>
        <div className="step__body">
          {SESSIONS.map((item) => (
            <button
              key={item.slug}
              type="button"
              className={`chip${year ? '' : ' chip--quiet'}`}
              aria-pressed={session === item.slug}
              disabled={!year}
              onClick={() => setSession(item.slug)}
            >
              {item.name} <span className="chip--quiet">({item.note})</span>
            </button>
          ))}
        </div>
      </section>

      <section className="step">
        <div className="step__head">
          <span className="step__n">4</span>
          <span className="step__title">Paper</span>
          {session ? null : <span className="step__hint">pick a session first</span>}
        </div>
        <div className="step__body" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          {codes.map((code) => (
            <div key={code.code} style={{ marginBottom: 8 }}>
              <p className="paper-row__meta" style={{ margin: '0 0 6px' }}>
                {code.name} · {code.code}
              </p>
              {code.components.map((component) => {
                const key = `${code.code}|${year}|${session}|${component.slug}`;
                const has = brought.has(key);
                return (
                  <button
                    key={component.slug}
                    type="button"
                    className="paper-row"
                    style={{ marginBottom: 6 }}
                    disabled={!year || !session}
                    onClick={() => open(code.code, component.slug)}
                  >
                    <span className="paper-row__title">{component.title}</span>
                    <span className="paper-row__meta">
                      {has ? 'your paper' : year && session ? `${year} · ${sessionName(session)}` : '—'}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          {subject && codes.length === 0 ? (
            <p className="paper-row__meta">No papers in this subject yet.</p>
          ) : null}
          {!subject ? (
            <p className="paper-row__meta">Pick a subject to see the papers.</p>
          ) : null}
        </div>
      </section>

      <p className="visually-hidden">
        {subject
          ? `Showing papers for ${SUBJECTS.find((s) => s.slug === subject)?.name}.`
          : 'Showing every subject.'}
      </p>
    </div>
  );
}
