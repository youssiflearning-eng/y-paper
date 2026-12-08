"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { topicIndex } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";

/**
 * Maths Genie style topic index: subject tabs, then a plain list of
 * topics with Questions and Mark scheme links.
 */
export function TopicIndex() {
  const subjects = topicIndex.subjects;
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (active + 1) % subjects.length;
    if (event.key === "ArrowLeft")
      next = (active - 1 + subjects.length) % subjects.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = subjects.length - 1;
    if (next === null) return;

    event.preventDefault();
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const subject = subjects[active];

  return (
    <section id="topics" className="section bg-blush">
      <div className="wrap">
        <div className="max-w-2xl">
          <h2 className="section-title">
            {topicIndex.headingLead}
            <MarkHighlight>{topicIndex.headingMarked}</MarkHighlight>
            {topicIndex.headingTail}
          </h2>
          <p className="lead mt-4">{topicIndex.sub}</p>
        </div>

        <div
          role="tablist"
          aria-label={topicIndex.tabsLabel}
          className="mt-8 flex flex-wrap gap-2.5"
          onKeyDown={handleKeyDown}
        >
          {subjects.map((item, i) => (
            <button
              key={item.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`topic-tab-${item.id}`}
              aria-selected={i === active}
              aria-controls={`topic-panel-${item.id}`}
              tabIndex={i === active ? 0 : -1}
              onClick={() => setActive(i)}
              className={`tab${i === active ? " tab--active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div
          role="tabpanel"
          id={`topic-panel-${subject.id}`}
          aria-labelledby={`topic-tab-${subject.id}`}
          tabIndex={0}
          className="sheet mt-5 overflow-hidden"
        >
          <ul>
            {subject.topics.map((topic) => (
              <li
                key={topic.name}
                className="row-sweep flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 border-b border-blush-border py-3.5 pr-4 pl-12 last:border-b-0 sm:pr-6 sm:pl-14"
              >
                <span className="font-medium">{topic.name}</span>
                <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
                  <span className="tabular-nums text-burgundy/70">
                    {topic.questions} questions
                  </span>
                  <Link href="/app-preview" className="link-quiet">
                    {topicIndex.questionLink}
                  </Link>
                  <Link href="/app-preview" className="link-quiet">
                    {topicIndex.markSchemeLink}
                  </Link>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
