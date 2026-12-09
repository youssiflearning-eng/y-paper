'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  SESSIONS,
  SUBJECTS,
  YEARS,
  componentsFor,
  paperPath,
  sessionName,
  subjectBySlug,
  type SessionSlug,
  type SubjectSlug,
} from '@/lib/catalogue';
import { listPapers } from '@/lib/firebase/store';

/**
 * Four steps on one screen: subject, year, session, paper.
 *
 * The student never has to answer a question about themselves, and never has to
 * type anything: four taps is faster than typing. Every past paper of Biology,
 * Physics and Chemistry is in here.
 */
export function PaperPicker({ uid }: { uid: string }) {
  const router = useRouter();
  const [subject, setSubject] = useState<SubjectSlug | null>(null);
  const [year, setYear] = useState<number | null>(null);
  const [session, setSession] = useState<SessionSlug | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    listPapers(uid)
      .then((papers) => {
        if (cancelled) return;
        setMine(
          new Set(
            papers.map(
              (paper) =>
                `${paper.meta.code}|${paper.meta.year}|${paper.meta.session}|${paper.meta.component}`,
            ),
          ),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const chosen = subject ? subjectBySlug(subject) : undefined;
  const components = useMemo(
    () => (chosen && session ? componentsFor(chosen.code, session) : []),
    [chosen, session],
  );

  const open = (component: string) => {
    if (!chosen || !year || !session) return;
    router.push(paperPath({ code: chosen.code, year, session, component }));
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
              {item.name} <span className="chip--quiet">{item.code}</span>
            </button>
          ))}
        </div>
        {chosen ? <p className="step__blurb">{chosen.blurb}</p> : null}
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
          {components.map((component) => {
            const key = `${chosen?.code}|${year}|${session}|${component.slug}`;
            const has = mine.has(key);
            return (
              <button
                key={component.slug}
                type="button"
                className="paper-row"
                disabled={!year || !session}
                onClick={() => open(component.slug)}
              >
                <span className="paper-row__title">{component.title}</span>
                <span className="paper-row__meta">
                  {has
                    ? 'your paper'
                    : year && session
                      ? `${component.marks} marks · ${component.minutes} min · ${year} ${sessionName(session)}`
                      : '—'}
                </span>
              </button>
            );
          })}
          {chosen && session && components.length === 0 ? (
            <p className="paper-row__meta">No papers in this session.</p>
          ) : null}
          {!chosen ? <p className="paper-row__meta">Pick a subject to see the papers.</p> : null}
        </div>
      </section>

      <p className="visually-hidden">
        {chosen
          ? `Showing papers for ${chosen.name}, code ${chosen.code}.`
          : 'Showing every subject.'}
      </p>
    </div>
  );
}
