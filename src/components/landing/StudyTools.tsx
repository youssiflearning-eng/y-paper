"use client";

import { studyTools } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";
import { useInView } from "@/components/ui/useInView";

const ICONS: Record<string, string[]> = {
  flashcards: [
    "M4 8 h12 a2 2 0 0 1 2 2 v9 a2 2 0 0 0 -2 -2 h-12 z",
    "M8 5 h12 a2 2 0 0 1 2 2 v9",
  ],
  notebook: [
    "M7 4 h12 v16 h-12 z",
    "M7 4 a2 2 0 0 0 -2 2 v12 a2 2 0 0 0 2 2",
    "M11 9 h4",
    "M11 13 h4",
  ],
  timed: [
    "M12 3 a9 9 0 1 1 0 18 a9 9 0 1 1 0 -18",
    "M12 7 v5 l3.5 2.5",
  ],
  calculator: [
    "M7 4 h10 a1 1 0 0 1 1 1 v14 a1 1 0 0 1 -1 1 h-10 a1 1 0 0 1 -1 -1 v-14 a1 1 0 0 1 1 -1",
    "M9 8 h6",
    "M9 12 h.01",
    "M12.5 12 h.01",
    "M16 12 h.01",
    "M9 16 h.01",
    "M12.5 16 h.01",
    "M16 16 h.01",
  ],
  annotation: [
    "M4 20 h4 L19 9 a2.4 2.4 0 0 0 -3.4 -3.4 L4.6 16.6 z",
    "M14.5 7 l3 3",
  ],
  offline: ["M12 4 v10", "M8 11 l4 4 4 -4", "M5 19 h14"],
};

export function StudyTools() {
  const { ref, inView } = useInView<HTMLUListElement>({ threshold: 0.15 });

  return (
    <section id="tools" className="section bg-blush">
      <div className="wrap">
        <div className="max-w-2xl">
          <h2 className="section-title">
            {studyTools.headingLead}
            <MarkHighlight>{studyTools.headingMarked}</MarkHighlight>
          </h2>
          <p className="lead mt-4">{studyTools.sub}</p>
        </div>

        <ul ref={ref} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {studyTools.items.map((item) => (
            <li key={item.id} className="sheet sheet--plain p-5">
              <svg
                viewBox="0 0 24 24"
                className={`pen h-7 w-7${inView ? " is-drawn" : ""}`}
                fill="none"
                stroke="#5d022a"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                focusable="false"
              >
                {(ICONS[item.id] ?? []).map((d, i) => (
                  <path key={i} d={d} pathLength={100} />
                ))}
              </svg>
              <h3 className="mt-4">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-burgundy/70">
                {item.body}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
