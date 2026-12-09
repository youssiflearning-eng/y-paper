'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import type { PaperMeta } from '@/lib/firebase/store';
import { authHeaders } from '@/lib/firebase/client';
import type { QuotaState } from '@/lib/quota';
import {
  LEVELS,
  SESSIONS,
  SUBJECTS,
  YEARS,
  catalogueSize,
  componentsFor,
  paperPath,
  perYear,
  sessionName,
  subjectOf,
  subjectsOfLevel,
} from '@/lib/catalogue';
import {
  ArrowRightIcon,
  BoltIcon,
  ClockIcon,
  GridIcon,
  PageIcon,
  PlusIcon,
  StackIcon,
  TargetIcon,
} from '@/components/ui/Icons';

interface Stats {
  papers: number;
  pagesMarked: number;
  marksAwarded: number;
  marksAvailable: number;
  quota: QuotaState;
}

interface Props {
  name: string | null;
  papers: { id: string; meta: PaperMeta }[];
}

function first(name: string | null): string {
  const source = (name || '').trim();
  if (!source) return 'there';
  return source.split(/[\s@.]+/)[0].replace(/^./, (c) => c.toUpperCase());
}

/**
 * The dashboard.
 *
 * The first thing a student sees after signing in, and it answers three
 * questions without a tap: how much have I done, how much is left today, and
 * what do I open next.
 *
 * Every number is real. The quota comes from the server's own ledger, the pages
 * and marks come from the marking runs, and the papers come from the student's
 * own collection. A deployment without a service account shows the papers and
 * says the rest is unavailable rather than showing a zero that looks like work
 * not done.
 */
export function Dashboard({ name, papers }: Props) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [statsState, setStatsState] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch('/api/stats', {
          cache: 'no-store',
          headers: await authHeaders(),
        });
        if (cancelled) return;
        if (!response.ok) {
          setStatsState('unavailable');
          return;
        }
        setStats((await response.json()) as Stats);
        setStatsState('ready');
      } catch {
        if (!cancelled) setStatsState('unavailable');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const recent = useMemo(
    () =>
      [...papers]
        .sort((a, b) => (b.meta.year ?? 0) - (a.meta.year ?? 0))
        .slice(0, 6),
    [papers],
  );

  // Nothing about the quota is guessed: until the server answers, the chip
  // says so rather than showing five pages the student may not have.
  const quota = stats?.quota;
  const limit = quota?.limit ?? 0;
  const remaining = quota?.remaining ?? 0;
  const quotaKnown = Boolean(quota);
  const percent =
    stats && stats.marksAvailable > 0
      ? Math.round((stats.marksAwarded / stats.marksAvailable) * 100)
      : 0;

  const resetsIn = useMemo(() => {
    if (!quota?.resets_at) return null;
    const ms = new Date(quota.resets_at).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return 'soon';
    const hours = Math.floor(ms / 3_600_000);
    const minutes = Math.round((ms % 3_600_000) / 60_000);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  }, [quota?.resets_at]);

  // a starting suggestion: the newest session of the newest year that the
  // student has not opened yet, so "open a paper" is never a dead end
  const suggestion = useMemo(() => {
    const opened = new Set(papers.map((p) => p.id));
    const year = YEARS[0];
    for (const session of SESSIONS) {
      for (const subject of SUBJECTS) {
        for (const component of componentsFor(subject.code, session.slug)) {
          const id = `${subject.code}-${year}-${session.slug}-${component.slug}`;
          if (opened.has(id)) continue;
          return {
            subject: subject.name,
            level: subject.level,
            code: subject.code,
            year,
            session: session.slug,
            sessionName: sessionName(session.slug),
            component: component.slug,
            componentTitle: component.short,
            href: paperPath({
              code: subject.code,
              year,
              session: session.slug,
              component: component.slug,
            }),
          };
        }
      }
    }
    return null;
  }, [papers]);

  return (
    <div className="dash">
      <p className="page__eyebrow">Dashboard</p>
      <h1 className="dash__hello">
        Hello, <em>{first(name)}</em>.
      </h1>
      <p className="dash__sub">
        {papers.length > 0
          ? 'Pick one up where you left off, or start a new one — the ink is saved as you write.'
          : `${catalogueSize()} papers are waiting. Choose one, bring the file, and write on it.`}
      </p>

      <div className="dash__stats">
        <div className="stat">
          <span className="stat__label">Pages marked</span>
          <span className="stat__value">{statsState === 'ready' ? (stats?.pagesMarked ?? 0) : '—'}</span>
          <span className="stat__note">
            {statsState === 'ready' ? 'Every page, ever' : statsState === 'loading' ? 'Counting…' : 'Not available yet'}
          </span>
        </div>

        <div className="stat">
          <span className="stat__label">Marks earned</span>
          <span className="stat__value">
            {statsState === 'ready' ? (stats?.marksAwarded ?? 0) : '—'}
            {statsState === 'ready' && stats && stats.marksAvailable > 0 ? (
              <small>/ {stats.marksAvailable}</small>
            ) : null}
          </span>
          <span className="stat__note">
            {statsState === 'ready' && stats && stats.marksAvailable > 0
              ? `${percent}% of everything marked`
              : statsState === 'ready'
                ? 'Nothing marked yet'
                : '\u00a0'}
          </span>
        </div>

        <div className="stat">
          <span className="stat__label">Papers open</span>
          <span className="stat__value">{papers.length}</span>
          <span className="stat__note">Your own files, kept private</span>
        </div>

        <div className="stat">
          <span className="stat__label">Pages left today</span>
          <span className="stat__value">
            {quotaKnown ? remaining : '—'}
            {quotaKnown ? <small>of {limit}</small> : null}
          </span>
          {quotaKnown ? (
            <div className="meter" aria-hidden="true">
              {Array.from({ length: limit }, (_, index) => (
                <i key={index} data-on={index < remaining} />
              ))}
            </div>
          ) : null}
          <span className="stat__note">
            {/* the window rolls: a page comes back exactly 24 hours after it was
                used, so what returns next is ONE page, not all five */}
            {quotaKnown
              ? remaining >= limit
                ? `${limit} a day. Each page returns 24 hours after you use it.`
                : resetsIn
                  ? `Next page back in ${resetsIn}`
                  : 'The next page is available now'
              : statsState === 'loading'
                ? 'Checking…'
                : 'Not available yet'}
          </span>
        </div>
      </div>

      <div className="dash__grid">
        <section className="panel" aria-labelledby="recent-title">
          <div className="panel__head">
            <h2 className="panel__title" id="recent-title">
              Your papers
            </h2>
            <Link className="btn btn--ghost btn--sm" href="/papers">
              <PlusIcon size={14} />
              Open a paper
            </Link>
          </div>
          <div className="panel__body">
            {recent.length === 0 ? (
              <p className="panel__empty">
                Nothing open yet. Choose a subject and a paper, and bring the file you were given —
                it becomes yours to write on.
              </p>
            ) : (
              recent.map((paper) => {
                const subject = subjectOf(paper.meta.code);
                const component = subject?.components.find(
                  (item) => item.slug === paper.meta.component,
                );
                const href = paperPath({
                  code: paper.meta.code,
                  year: paper.meta.year,
                  session: paper.meta.session as 'march-june' | 'october-november',
                  component: paper.meta.component,
                });
                const markable = Boolean(paper.meta.markSchemeText);
                return (
                  <Link className="row" href={href} key={paper.id}>
                    <span className="row__badge">{paper.meta.code}</span>
                    <span className="row__main">
                      <span className="row__title">
                        {subject?.name ?? paper.meta.code} · {component?.short ?? paper.meta.component}
                      </span>
                      <span className="row__meta">
                        {paper.meta.year} · {sessionName(paper.meta.session)} ·{' '}
                        {paper.meta.pageCount
                          ? `${paper.meta.pageCount} pages`
                          : 'opened, not read yet'}
                      </span>
                    </span>
                    <span className="row__side">
                      <span className={`tag ${markable ? 'tag--ok' : ''}`}>
                        {markable ? 'Markable' : 'Needs the mark scheme'}
                      </span>
                      <ArrowRightIcon size={15} />
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </section>

        <div style={{ display: 'grid', gap: 'clamp(20px,2.4vw,32px)' }}>
          {suggestion ? (
            <section className="panel" aria-labelledby="next-title">
              <div className="panel__head">
                <h2 className="panel__title" id="next-title">
                  Start here
                </h2>
                <span className="tag tag--brand">
                  <BoltIcon size={11} />
                  Newest
                </span>
              </div>
              <div style={{ padding: '18px 22px 22px' }}>
                <p
                  style={{
                    fontFamily: 'var(--font-display)',
                    fontSize: 26,
                    lineHeight: 1.15,
                    letterSpacing: '-0.02em',
                  }}
                >
                  {suggestion.subject}
                  <br />
                  <span style={{ fontStyle: 'italic', color: 'var(--burgundy)' }}>
                    {suggestion.componentTitle}
                  </span>
                </p>
                <p className="row__meta" style={{ marginTop: 8 }}>
                  {suggestion.level} · {suggestion.year} · {suggestion.sessionName}
                </p>
                <Link
                  className="btn btn--primary btn--block"
                  href={suggestion.href}
                  style={{ marginTop: 18 }}
                >
                  Open this paper
                  <ArrowRightIcon size={15} />
                </Link>
              </div>
            </section>
          ) : null}

          <section className="panel" aria-labelledby="how-title">
            <div className="panel__head">
              <h2 className="panel__title" id="how-title">
                How a page is marked
              </h2>
            </div>
            <div style={{ padding: '6px 10px 14px' }}>
              {[
                { icon: <GridIcon size={15} />, text: 'Choose a paper and bring the file you have.' },
                { icon: <PageIcon size={15} />, text: 'Write the answers on the page, in black ink.' },
                { icon: <TargetIcon size={15} />, text: 'Press Mark this page — each part is scored.' },
                { icon: <StackIcon size={15} />, text: 'The correction says why a mark was lost.' },
                { icon: <ClockIcon size={15} />, text: 'Five pages a day; a failed page is free.' },
              ].map((row) => (
                <div className="row" key={row.text} style={{ padding: '10px 12px' }}>
                  <span
                    className="show__mark"
                    style={{ width: 30, height: 30, flex: 'none' }}
                    aria-hidden="true"
                  >
                    {row.icon}
                  </span>
                  <span className="row__main">
                    <span className="row__meta" style={{ marginTop: 0, fontSize: 13, color: 'var(--ink-2)' }}>
                      {row.text}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* the whole catalogue, qualification by qualification — not a row of
          cramped cards, a real index of what is inside the product */}
      <section className="dash__cat">
        <div className="dash__cat-head">
          <p className="section__eyebrow">The catalogue</p>
          <h2 className="dash__cat-title">
            Six subjects. Eleven years. <em>Both series.</em>
          </h2>
          <p className="page__sub">
            {catalogueSize()} papers in all, and every one of them opens the same way: you bring
            the file, and the page becomes yours to write on.
          </p>
        </div>

        {LEVELS.map((level) => (
          <div className="dash__level" key={level.slug}>
            <div className="dash__level-head">
              <h3>{level.name}</h3>
              <span>{level.note}</span>
            </div>
            <div className="dash__level-grid">
              {subjectsOfLevel(level.slug).map((subject) => (
                <Link className="catcard" href={`/papers?subject=${subject.slug}`} key={subject.slug}>
                  <span className="catcard__code">{subject.code}</span>
                  <span className="catcard__name">{subject.name}</span>
                  <span className="catcard__blurb">{subject.blurb}</span>
                  <span className="catcard__stats">
                    <span>
                      <b>{perYear(subject.code)}</b> papers a year
                    </span>
                    <span>
                      <b>{subject.components.length}</b> components
                    </span>
                  </span>
                  <span className="catcard__go">
                    Browse
                    <ArrowRightIcon size={14} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
