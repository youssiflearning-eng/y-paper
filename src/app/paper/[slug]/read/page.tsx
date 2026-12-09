import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaperReader } from "@/components/PaperReader";
import { findPaperBySlug, paperSubtitle, paperSlug, type Paper } from "@/lib/catalogue";

type Props = { params: Promise<{ slug: string }> };

function find(slug: string): Paper {
  const paper = findPaperBySlug(slug);
  if (!paper) notFound();
  return paper;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const paper = findPaperBySlug(slug);
  if (!paper) return { title: "Paper — y-Paper" };
  return { title: `${paper.code} ${paper.sessionLabel} — y-Paper`, description: paperSubtitle(paper) };
}

export default async function ReadPaperPage({ params }: Props) {
  const { slug } = await params;
  const paper = find(slug);
  return <PaperReader key={paperSlug(paper)} paper={paper} />;
}
