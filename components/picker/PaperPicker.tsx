'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  LEVELS,
  SESSIONS,
  SUBJECTS,
  YEARS,
  componentsFor,
  sessionName,
  subjectBySlug,
  subjectsOfLevel,
  type LevelSlug,
  type SessionSlug,
} from '@/lib/catalogue';
import { listPapers } from '@/lib/firebase/store';
import { ArrowRightIcon, CheckIcon } from '@/components/ui/Icons';

/**
 * The picker.
 *
 * Qualification, then subject, then year, then session, then paper. Each step
 * stays visible after it is answered, so changing the year never means
 * starting again, and the paper list is a real list with the marks and the
 * minutes on it, because that is what a student is actually choosing between.
 *
 * A paper already opened says so, which is how a student finds his way back
 * into work in progress.
 */
export function PaperPicker({ uid }: { uid: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const initial = params.get('subject');
  const seed = initial ? subjectBySlug(initial) : undefined;

  const [level, setLevel] = useState<LevelSlug | null>(seed?.levelSlug ?? null);
  const [subject, setSubject] = useState<string | null>(seed?.slug ?? null);
  const [year, setYear] = useState<number | null>(seed ? YEARS[0] : null);
  const [session, setSession] = useState<SessionSlug | null>(seed ? SESSIONS[0].slug : null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [loaded, setLoaded] = useState(false);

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
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  const chosen = subject ? subjectBySlug(subject) : undefined;
  const components = useMemo(
    () => (chosen && session ? componentsFor(chosen.code, session) : []),
    [chosen, session],
  );
  const inLevel = level ? subjectsOfLevel(level) : [];

  const open = (component: string) => {
    if (!chosen || !year || !session) return;
    router.push(`/p/${chosen.code}/${year}/${session}/${component}`);
  };

  /** Answer the qualification: it chooses the subject list, nothing else. */
  const chooseLevel = (slug: LevelSlug) => {
    setLevel(slug);
    if (chosen && chosen.levelSlug !== slug) {
      setSubject(null);
      setYear(null);
      setSession(null);
    }
  };

  /** Answer the subject: the newest year and the first series are a start. */
  const chooseSubject = (slug: string) => {
    setSubject(slug);
    setYear(YEARS[0]);
    setSession(SESSIONS[0].slug);
  };

  return (
    <div className="picker">
      <section className="pstep" data-active={!level} data-done={Boolean(level)}>
        <span className="pstep__n" aria-hidden="true">
          {level ? <CheckIcon size={15} /> : '1'}
        </span>
        <div className="pstep__body">
          <div className="pstep__title">
            <span>Qualification</span>
          </div>
          <div className="pstep__choices">
            {LEVELS.map((item) => (
              <button
                key={item.slug}
                type="button"
                className="chip chip--subject"
                aria-pressed={level === item.slug}
                onClick={() => chooseLevel(item.slug)}
              >
                {item.name}
                <span className="chip__code">{item.note}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="pstep" data-active={Boolean(level) && !subject} data-done={Boolean(subject)}>
        <span className="pstep__n" aria-hidden="true">
          {subject ? <CheckIcon size={15} /> : '2'}
        </span>
        <div className="pstep__body">
          <div className="pstep__title">
            <span>Subject</span>
            {chosen ? (
              <span className="pstep__hint">
                {chosen.name} · {chosen.code}
              </span>
            ) : level ? null : (
              <span className="pstep__hint">pick a qualification first</span>
            )}
          </div>
          <div className="pstep__choices">
            {inLevel.map((item) => (
              <button
                key={item.slug}
                type="button"
                className="chip chip--subject"
                aria-pressed={subject === item.slug}
                disabled={!level}
                onClick={() => chooseSubject(item.slug)}
              >
                {item.name}
                <span className="chip__code">{item.code}</span>
              </button>
            ))}
            {!level ? (
              <span className="picker__empty" style={{ padding: '10px 14px', border: 0 }}>
                {SUBJECTS.length} subjects are waiting above.
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <section
        className="pstep"
        data-active={Boolean(subject) && !year}
        data-done={Boolean(year)}
      >
        <span className="pstep__n" aria-hidden="true">
          {year ? <CheckIcon size={15} /> : '3'}
        </span>
        <div className="pstep__body">
          <div className="pstep__title">
            <span>Year</span>
            {subject ? null : <span className="pstep__hint">pick a subject first</span>}
          </div>
          <div className="yeargrid">
            {YEARS.map((item) => (
              <button
                key={item}
                type="button"
                className="chip"
                style={{ justifyContent: 'center' }}
                aria-pressed={year === item}
                disabled={!subject}
                onClick={() => setYear(item)}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section
        className="pstep"
        data-active={Boolean(year) && !session}
        data-done={Boolean(session)}
      >
        <span className="pstep__n" aria-hidden="true">
          {session ? <CheckIcon size={15} /> : '4'}
        </span>
        <div className="pstep__body">
          <div className="pstep__title">
            <span>Session</span>
            {year ? null : <span className="pstep__hint">pick a year first</span>}
          </div>
          <div className="pstep__choices">
            {SESSIONS.map((item) => (
              <button
                key={item.slug}
                type="button"
                className="chip"
                aria-pressed={session === item.slug}
                disabled={!year}
                onClick={() => setSession(item.slug)}
              >
                {item.name}
                <span className="chip__sub">{item.note}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="pstep" data-active={Boolean(session)} data-done={false}>
        <span className="pstep__n" aria-hidden="true">
          5
        </span>
        <div className="pstep__body">
          <div className="pstep__title">
            <span>Paper</span>
            {chosen && session ? (
              <span className="pstep__hint">
                {components.length} {components.length === 1 ? 'paper' : 'papers'} in{' '}
                {sessionName(session)}
              </span>
            ) : (
              <span className="pstep__hint">pick a subject first</span>
            )}
          </div>

          {!chosen ? (
            <p className="picker__empty">Pick a subject above and its papers appear here.</p>
          ) : components.length === 0 ? (
            <p className="picker__empty">
              {chosen.name} has no papers in this session. Try the other series.
            </p>
          ) : (
            <div className="sheet">
              {components.map((component, index) => {
                const key = `${chosen.code}|${year}|${session}|${component.slug}`;
                const has = mine.has(key);
                return (
                  <button
                    key={component.slug}
                    type="button"
                    className="sheet__row"
                    disabled={!year || !session}
                    onClick={() => open(component.slug)}
                  >
                    <span className="sheet__n" aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className="sheet__main">
                      <span className="sheet__title">{component.title}</span>
                      <span className="sheet__meta">
                        {component.marks} marks · {component.minutes} min
                        {year && session ? ` · ${year} ${sessionName(session)}` : ''}
                      </span>
                    </span>
                    <span className="row__side">
                      {has ? <span className="tag tag--brand">In your papers</span> : null}
                      <span className="sheet__go">
                        {has ? 'Reopen' : 'Open'}
                        <ArrowRightIcon size={14} />
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {loaded && mine.size > 0 ? (
            <p className="hint" style={{ marginTop: 14 }}>
              <CheckIcon size={13} />
              {mine.size} {mine.size === 1 ? 'paper is' : 'papers are'} already in your account
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
