import { faq } from "@/content";
import { MarkHighlight } from "@/components/ui/MarkHighlight";

export function Faq() {
  return (
    <section id="faq" className="section bg-blush">
      <div className="wrap">
        <div className="max-w-2xl">
          <h2 className="section-title">
            {faq.headingLead}
            <MarkHighlight>{faq.headingMarked}</MarkHighlight>
          </h2>
        </div>

        <div className="mt-8 max-w-3xl space-y-3">
          {faq.items.map((item) => (
            <details key={item.q} className="faq-item sheet py-5 pr-5 pl-12 sm:pl-14">
              <summary>{item.q}</summary>
              <p className="mt-3 pr-8 text-sm leading-relaxed text-burgundy/70">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
