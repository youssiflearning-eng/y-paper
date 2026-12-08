import { boards } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";
import { PenMark } from "@/components/ui/PenMark";

/** Exam boards — text only, underlined with a pen stroke. */
export function Boards() {
  return (
    <section id="boards" className="section bg-white">
      <div className="wrap">
        <div className="max-w-2xl">
          <h2 className="section-title">
            {boards.headingLead}
            <MarkHighlight>{boards.headingMarked}</MarkHighlight>
          </h2>
          <p className="lead mt-4">{boards.sub}</p>
        </div>

        <ul className="mt-10 grid gap-px overflow-hidden rounded-[12px] border border-blush-border bg-blush-border sm:grid-cols-3">
          {boards.items.map((name) => (
            <li
              key={name}
              className="flex flex-col items-center gap-3 bg-white px-6 py-10 text-center"
            >
              <span className="text-xl font-medium">{name}</span>
              <PenMark variant="underline" className="h-3 w-24" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
