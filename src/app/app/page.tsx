import type { Metadata } from "next";
import { studyApp, site } from "@/content";
import { StudyApp } from "@/components/study/StudyApp";

export const metadata: Metadata = {
  title: `${studyApp.metaTitle} — ${site.name}`,
  description: studyApp.metaDescription,
  robots: { index: false, follow: false },
};

export default function AppPage() {
  return <StudyApp />;
}
