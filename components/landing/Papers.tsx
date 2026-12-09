import { SUBJECTS, YEARS, SESSIONS, catalogueSize } from '@/lib/catalogue';

/**
 * The papers themselves.
 *
 * The numbers are the catalogue's own: the subjects, the codes, the years and
 * the sessions. Nothing here is typed out twice.
 */
export function Papers() {
  const from = YEARS[YEARS.length - 1];
  const to = YEARS[0];

  return (
    <section className="section" id="papers">
      <p className="section__eyebrow">The papers</p>
      <h2 className="section__title">
        Every paper you are going to sit, <em>waiting</em>.
      </h2>
      <p className="section__lead">
        {catalogueSize()} papers across three subjects, {from}–{to}, in both the March / June and
        October / November series.
      </p>

      <div className="papers">
        {SUBJECTS.map((subject) => (
          <article className="paper glass reveal" key={subject.slug}>
            <span className="paper__code">{subject.code}</span>
            <h3 className="paper__name">{subject.name}</h3>
            <p className="paper__blurb">{subject.blurb}</p>
            <span className="paper__meta">
              {subject.level} · {subject.components.length} papers a year ·{' '}
              {SESSIONS.length} sessions
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
