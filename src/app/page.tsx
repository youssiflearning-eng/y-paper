import type { Metadata } from "next";
import { site } from "@/content";
import { HomeContent } from "@/components/landing/HomeContent";

export const metadata: Metadata = {
  title: site.title,
  description: site.description,
};

export default function HomePage() {
  return <HomeContent />;
}
