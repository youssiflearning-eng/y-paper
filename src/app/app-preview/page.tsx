import type { Metadata } from "next";
import { appPreview } from "@/content";
import { PreviewApp } from "@/components/preview/PreviewApp";

export const metadata: Metadata = {
  title: appPreview.badge,
  description: appPreview.note,
  robots: { index: false },
};

export default function AppPreviewPage() {
  return <PreviewApp />;
}
