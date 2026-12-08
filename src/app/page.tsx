import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";
import { Hero } from "@/components/landing/Hero";
import { Grinder } from "@/components/landing/Grinder";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { TopicIndex } from "@/components/landing/TopicIndex";
import { DashboardTour } from "@/components/landing/DashboardTour";
import { StudyTools } from "@/components/landing/StudyTools";
import { Boards } from "@/components/landing/Boards";
import { Faq } from "@/components/landing/Faq";
import { Waitlist } from "@/components/landing/Waitlist";

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Grinder />
        <HowItWorks />
        <TopicIndex />
        <DashboardTour />
        <StudyTools />
        <Boards />
        <Faq />
        <Waitlist />
      </main>
      <SiteFooter />
    </>
  );
}
