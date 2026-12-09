import Link from 'next/link';
import {
  LEVELS,
  YEARS,
  SESSIONS,
  catalogueSize,
  perYear,
  subjectsOfLevel,
} from '@/lib/catalogue';
import { ArrowRightIcon } from '@/components/ui/Icons';

/**
 * The papers themselves.
 *
 * Two qualifications, each with its three sciences, and every number the
 * catalogue's own: the codes, the components, the years and the sessions.
 * Nothing here is typed out twice, so the page can never claim a paper the
 * product does not hold.
 */
export function Papers() {
  const from = YEARS[YEARS.length - 1];
  const to = YEARS[0];

  return (
    <section className="section" id="papers">
      <p className="section__eyebrow" data-reveal="fade">
        The papers
      </p>
      <h2 className="section__title" data-reveal>
        Every paper you are going to sit, <em>waiting</em>.
      </h2>
      <p className="section__lead" data-reveal data-reveal-delay="90">
        {catalogueSize()} papers across six subjects — A Level and IGCSE, Biology, Chemistry and
        Physics — {from}–{to}, in both the March / June and the October / November series.
      </p>

      {LEVELS.map((level) => (
        <div className="paperset" key={level.slug}>
          <div className="paperset__head" data-reveal="fade">
            <h3 className="paperset__name">{level.name}</h3>
            <span className="paperset__note">{level.note}</span>
          </div>

          <div className="papers papers--three" data-reveal="stagger" data-reveal-delay="110">
            {subjectsOfLevel(level.slug).map((subject) => (
              <article className="paper" key={subject.slug}>
                <div className="paper__top">
                  <span className="paper__code">{subject.code}</span>
                  <span className="paper__level">{level.short}</span>
                </div>
                <h4 className="paper__name">{subject.name}</h4>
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
                <Link className="paper__go" href={`/papers?subject=${subject.slug}`}>
                  Choose a paper
                  <ArrowRightIcon size={15} />
                </Link>
              </article>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}
