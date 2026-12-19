/**
 * SEO helpers: canonical URLs, hreflang alternates, Open Graph/Twitter
 * metadata and JSON-LD structured data. Everything is derived from the
 * central JSON (site url, seo section, page content).
 */
import type { Metadata } from "next";
import type { Content, Lang } from "./types";
import { absoluteUrlFor } from "./seo-url";
import { pickText } from "./localization";
import { langOgLocale } from "./utils";

export function getBaseUrl(content: Content): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const base = (envUrl || content.site.url || "http://localhost:3000").replace(/\/+$/, "");
  return base;
}

export function absoluteUrl(content: Content, path: string): string {
  return absoluteUrlFor(getBaseUrl(content), path);
}

interface PageMetaOptions {
  content: Content;
  lang: Lang;
  /** Language-relative canonical path, e.g. "/about" — alternates are derived per language. */
  basePath?: string;
  /** Explicit per-language alternate URLs (only needed when routes differ per language). */
  alternates?: Partial<Record<Lang, string>>;
  title: string;
  description?: string;
  ogImage?: string;
  index?: boolean;
}

export function buildPageMetadata(options: PageMetaOptions): Metadata {
  const { content, lang, title } = options;
  const base = getBaseUrl(content);
  const description = options.description?.trim() || pickText(content.seo.defaultDescription, lang) || title;
  const ogImage = options.ogImage || content.seo.ogImage || content.branding.coverImages[0];

  const canonicalPath =
    options.alternates?.[lang] ?? (options.basePath ? `/${lang}${options.basePath === "/" ? "" : options.basePath}` : `/${lang}`);

  const languages: Record<string, string> = {};
  if (options.alternates) {
    for (const l of content.site.languages) {
      const url = options.alternates[l];
      if (url) languages[l] = absoluteUrlFor(base, url);
    }
  } else if (options.basePath) {
    for (const l of content.site.languages) {
      languages[l] = absoluteUrlFor(base, `/${l}${options.basePath === "/" ? "" : options.basePath}`);
    }
  }
  languages["x-default"] = languages[content.site.defaultLanguage] ?? absoluteUrlFor(base, `/${content.site.defaultLanguage}`);

  const ogImages = ogImage ? [{ url: absoluteUrlFor(base, ogImage) }] : undefined;

  return {
    title,
    description,
    alternates: {
      canonical: absoluteUrlFor(base, canonicalPath),
      languages,
    },
    robots: options.index === false ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      title,
      description,
      url: absoluteUrlFor(base, canonicalPath),
      siteName: content.site.name,
      locale: langOgLocale(lang),
      alternateLocale: content.site.languages.filter((l) => l !== lang).map((l) => langOgLocale(l)),
      type: "website",
      images: ogImages,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImages?.map((i) => i.url),
      ...(content.seo.twitterHandle ? { site: content.seo.twitterHandle } : {}),
    },
  };
}

/* ---------- JSON-LD structured data ---------- */

export function organizationJsonLd(content: Content): Record<string, unknown> {
  const base = getBaseUrl(content);
  const org = content.seo.organization;
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: org.name || content.site.name,
    ...(org.legalName ? { legalName: org.legalName } : {}),
    alternateName: content.site.nameBn,
    url: org.url || base,
    logo: org.logo ? absoluteUrlFor(base, org.logo) : undefined,
    sameAs: org.sameAs,
    slogan: pickText(content.site.tagline, "bn"),
    contactPoint: content.contact.email
      ? [
          {
            "@type": "ContactPoint",
            contactType: "customer support",
            email: content.contact.email,
            availableLanguage: ["bn", "en"],
          },
        ]
      : undefined,
  };
}

export function websiteJsonLd(content: Content, lang: Lang): Record<string, unknown> {
  const base = getBaseUrl(content);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: content.site.name,
    alternateName: content.site.nameBn,
    url: absoluteUrlFor(base, `/${lang}`),
    inLanguage: lang === "bn" ? "bn-BD" : "en",
    description: pickText(content.seo.defaultDescription, lang),
  };
}

export function breadcrumbJsonLd(content: Content, items: { name: string; path: string }[]): Record<string, unknown> {
  const base = getBaseUrl(content);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrlFor(base, item.path),
    })),
  };
}

export function faqJsonLd(
  items: { question: { bn?: string | null; en?: string | null }; answer: { bn?: string | null; en?: string | null } }[],
  lang: Lang,
): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items
      .filter((i) => i.question[lang] && i.answer[lang])
      .map((i) => ({
        "@type": "Question",
        name: i.question[lang],
        acceptedAnswer: { "@type": "Answer", text: i.answer[lang] },
      })),
  };
}

export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] | null }) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
