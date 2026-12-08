import { howItWorks } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";
import { PenMark } from "@/components/ui/PenMark";

export function HowItWorks() {
  return (
    <section id="how" className="section bg-white">
      <div className="wrap">
        <div className="max-w-2xl">
          <p className="eyebrow">{howItWorks.eyebrow}</p>
          <h2 className="section-title mt-3">
            {howItWorks.headingLead}
            <MarkHighlight>{howItWorks.headingMarked}</MarkHighlight>
          </h2>
          <p className="lead mt-4">{howItWorks.sub}</p>
        </div>

        <ol className="mt-10 grid gap-4 md:grid-cols-3">
          {howItWorks.steps.map((step, i) => (
            <li key={step.title} className="sheet sheet--plain sheet--blush p-5">
              <div className="relative flex h-14 w-14 items-center justify-center">
                <span className="text-lg font-semibold" aria-hidden="true">
                  {i + 1}
                </span>
                <PenMark
                  variant="circle"
                  className="absolute inset-0 h-full w-full"
                />
              </div>
              <h3 className="mt-4">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-burgundy/70">
                {step.body}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
