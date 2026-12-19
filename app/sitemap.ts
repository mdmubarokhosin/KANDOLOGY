import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

/**
 * Sitemap — every public brand page in both languages. There are no
 * news/article URLs in this project (scope restriction), so the sitemap
 * is a clean, human-readable list of brand pages.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const content = getContent();
  if (!content) return [];

  const base = absoluteUrl(content, "/");
  const brandPages = [
    "/",
    "/about",
    "/story",
    "/purpose",
    "/mission",
    "/vision",
    "/categories",
    "/philosophy",
    "/values",
    "/community",
    "/faq",
    "/contact",
    "/privacy",
    "/terms",
  ];
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [];

  for (const lang of content.site.languages) {
    for (const page of brandPages) {
      entries.push({
        url: absoluteUrl(content, `/${lang}${page === "/" ? "" : page}`),
        lastModified: now,
        changeFrequency: page === "/" ? "weekly" : "monthly",
        priority: page === "/" ? 1 : 0.7,
        alternates: {
          languages: {
            bn: absoluteUrl(content, `/bn${page === "/" ? "" : page}`),
            en: absoluteUrl(content, `/en${page === "/" ? "" : page}`),
          },
        },
      });
    }
  }

  void base;
  return entries;
}
