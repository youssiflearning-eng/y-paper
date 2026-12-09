import Link from 'next/link';
import { SUBJECTS, YEARS, SESSIONS, catalogueSize, componentsFor } from '@/lib/catalogue';
import { ArrowRightIcon } from '@/components/ui/Icons';

/** How many papers of one subject a student sits in a year: both sessions. */
function perYear(code: string): number {
  return SESSIONS.reduce((total, session) => total + componentsFor(code, session.slug).length, 0);
}

/**
 * The papers themselves.
 *
 * The numbers are the catalogue's own: the subjects, the codes, the years and
 * the sessions. Nothing here is typed out twice, so the page can never claim a
 * paper the product does not hold.
 */
export function Papers() {
  const from = YEARS[YEARS.length - 1];
  const to = YEARS[0];
  const total = catalogueSize();

  return (
    <section className="section" id="papers">
      <p className="section__eyebrow">The papers</p>
      <h2 className="section__title">
        Every paper you are going to sit, <em>waiting</em>.
      </h2>
      <p className="section__lead">
        {total} papers across three subjects, {from}–{to}, in both the March / June and the
        October / November series.
      </p>

      <div className="papers">
        {SUBJECTS.map((subject) => (
          <article className="paper" key={subject.slug}>
            <div className="paper__top">
              <span className="paper__code">{subject.code}</span>
              <span className="paper__level">{subject.level}</span>
            </div>
            <h3 className="paper__name">{subject.name}</h3>
            <p className="paper__blurb">{subject.blurb}</p>
            <div className="paper__stats">
              <span className="paper__stat">
                <b>{perYear(subject.code)}</b>
                <span>papers a year</span>
              </span>
              <span className="paper__stat">
                <b>{SESSIONS.length}</b>
                <span>sessions</span>
              </span>
              <span className="paper__stat">
                <b>{subject.components.length}</b>
                <span>components</span>
              </span>
            </div>
            {/* the catalogue is public: a student can see every paper before
                handing over an account, and the gate is at the paper, not the
                door */}
            <Link className="paper__go" href={`/papers?subject=${subject.slug}`}>
              Choose a paper
              <ArrowRightIcon size={15} />
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}
