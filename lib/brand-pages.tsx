/**
 * Shared factory for brand landing pages — keeps each route file tiny
 * while every page still gets its own metadata, breadcrumbs and
 * structured data.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getContent } from "./content";
import { isLang, pickText } from "./localization";
import { buildPageMetadata, breadcrumbJsonLd, faqJsonLd, JsonLd } from "./seo";
import { LandingSections } from "@/components/brand/landing-sections";
import { Breadcrumbs } from "@/components/shared/breadcrumbs";
import type { FaqItem, PageKey, Lang } from "./types";

export const BRAND_PAGE_BASES: Record<PageKey, string> = {
  about: "/about",
  story: "/story",
  purpose: "/purpose",
  mission: "/mission",
  vision: "/vision",
  categories: "/categories",
  philosophy: "/philosophy",
  values: "/values",
  community: "/community",
  faq: "/faq",
  contact: "/contact",
};

export async function brandPageMetadata(
  args: { params: Promise<{ lang: string }> },
  pageKey: PageKey,
): Promise<Metadata> {
  const { lang: rawLang } = await args.params;
  if (!isLang(rawLang)) notFound();
  const content = getContent();
  if (!content) return {};
  const page = content.pages[pageKey];
  return buildPageMetadata({
    content,
    lang: rawLang,
    basePath: BRAND_PAGE_BASES[pageKey],
    title: pickText(page.title, rawLang),
    description: pickText(page.description, rawLang),
  });
}

export async function BrandPageView({
  params,
  pageKey,
}: {
  params: Promise<{ lang: string }>;
  pageKey: PageKey;
}) {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) notFound();
  const lang: Lang = rawLang;
  const content = getContent();
  if (!content) return null;
  const page = content.pages[pageKey];
  const title = pickText(page.title, lang);
  const base = BRAND_PAGE_BASES[pageKey];

  const faqItems = pageKey === "faq" ? ((page as { items?: FaqItem[] }).items ?? []) : [];

  return (
    <>
      <Breadcrumbs lang={lang} items={[{ label: title }]} />
      <JsonLd
        data={[
          breadcrumbJsonLd(content, [
            { name: content.site.name, path: `/${lang}` },
            { name: title, path: `/${lang}${base}` },
          ]),
          ...(pageKey === "faq" && faqItems.length > 0 ? [faqJsonLd(faqItems, lang)] : []),
        ]}
      />
      <LandingSections content={content} lang={lang} page={pageKey} />
    </>
  );
}
