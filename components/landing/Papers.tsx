import Link from 'next/link';
import { YEARS, SESSIONS, SUBJECTS, catalogueSize, perYear } from '@/lib/catalogue';
import { ArrowRightIcon } from '@/components/ui/Icons';
import { Sweep, Scribble } from '@/components/Marks';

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
        Every paper you are going to sit, <Sweep>waiting</Sweep>.
      </h2>
      <p className="section__lead" data-reveal data-reveal-delay="90">
        {catalogueSize()} papers across three sciences — Biology, Chemistry and Physics —{' '}
        {from}–{to}, in both the March / June and the October / November series.
      </p>

      <div className="paperset">
        <div className="paperset__head" data-reveal="fade">
          <h3 className="paperset__name">IGCSE</h3>
          <span className="paperset__note">0610 · 0620 · 0625</span>
        </div>

        <div className="papers papers--three" data-reveal="stagger" data-reveal-delay="110">
          {SUBJECTS.map((subject) => (
            <article className="paper" key={subject.slug}>
              <div className="paper__top">
                <span className="paper__code">{subject.code}</span>
                <span className="paper__level">IGCSE</span>
              </div>
              <h4 className="paper__name">
                <Scribble>{subject.name}</Scribble>
              </h4>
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
    </section>
  );
}
