import { Hero, MobileCta, SiteTopBar } from "@/components/landing/Hero";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { WatchMarked } from "@/components/landing/WatchMarked";
import {
  Closing,
  CreditsSection,
  MarksSection,
  PapersSection,
  QuestionsSection,
} from "@/components/landing/Sections";

export default function LandingPage() {
  return (
    <>
      <SiteTopBar />
      <main className="landing" id="main">
        <Hero />
        <HowItWorks />
        <WatchMarked />
        <CreditsSection />
        <MarksSection />
        <QuestionsSection />
        <PapersSection />
        <Closing />
      </main>
      <MobileCta />
    </>
  );
}
