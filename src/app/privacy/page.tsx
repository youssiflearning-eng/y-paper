import type { Metadata } from "next";
import { legal } from "@/content";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

const page = legal.privacy;

export const metadata: Metadata = {
  title: page.title,
  description: page.intro,
};

export default function PrivacyPage() {
  return (
    <>
      <SiteHeader />
      <main className="section bg-white">
        <div className="wrap">
          <div className="max-w-3xl">
            <p className="eyebrow">{page.updated}</p>
            <h1 className="section-title mt-3">{page.title}</h1>
            <p className="lead mt-4">{page.intro}</p>

            <div className="mt-8 space-y-4">
              {page.sections.map((section) => (
                <section
                  key={section.heading}
                  className="sheet py-5 pr-5 pl-12 sm:py-6 sm:pr-6 sm:pl-14"
                >
                  <h2 className="text-lg">{section.heading}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-burgundy/70">
                    {section.body}
                  </p>
                </section>
              ))}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
