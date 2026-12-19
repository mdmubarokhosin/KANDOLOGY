import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "@/lib/content";
import { isLang } from "@/lib/localization";
import { MaintenanceScreen } from "@/components/maintenance/maintenance-screen";
import type { Lang } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Maintenance experience page. The REAL enforcement happens in
 * middleware.ts (HTTP 503 for every public route). This route exists so:
 * - the owner can preview the design when maintenance is OFF;
 * - a fallback render exists if middleware is unavailable.
 * Always noindex.
 */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Maintenance",
    robots: { index: false, follow: false },
  };
}

export default async function MaintenancePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) notFound();
  const lang: Lang = rawLang;
  const content = getContent();
  if (!content) return null;

  const preview = !content.maintenance.enabled;
  return <MaintenanceScreen content={content} lang={lang} preview={preview} />;
}
