import { JsonLd, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { getContent } from "@/lib/content";
import { isLang } from "@/lib/localization";
import { HomepageSections } from "@/components/brand/homepage-sections";
import { notFound } from "next/navigation";
import type { Lang } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) notFound();
  const lang: Lang = rawLang;
  const content = getContent();
  if (!content) return null;

  return (
    <>
      <HomepageSections content={content} lang={lang} />
      <JsonLd data={[organizationJsonLd(content), websiteJsonLd(content, lang)]} />
    </>
  );
}
