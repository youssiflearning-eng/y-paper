import type { Metadata } from "next";
import { legal } from "@/content";
import { LegalLayout } from "@/components/site/LegalLayout";

const page = legal.privacy;

export const metadata: Metadata = {
  title: `${page.title} — Y-Paper`,
  description: page.intro,
};

export default function PrivacyPage() {
  return (
    <LegalLayout>
      <div className="max-w-3xl">
        <p className="eyebrow">{page.updated}</p>
        <h1 className="section-title mt-3">{page.title}</h1>
        <p className="mt-5 text-base leading-7 text-burgundy/75">{page.intro}</p>
        <div className="mt-8 space-y-4">
          {page.sections.map((section) => (
            <section key={section.heading} className="rounded-2xl border border-blush-border bg-white p-5 sm:p-6">
              <h2 className="text-lg font-semibold">{section.heading}</h2>
              <p className="mt-2 text-sm leading-6 text-burgundy/70">{section.body}</p>
            </section>
          ))}
        </div>
      </div>
    </LegalLayout>
  );
}
