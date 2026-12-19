/**
 * Zod schema for data/kandology.json.
 *
 * The central JSON is validated on the server with Zod before rendering
 * (see lib/validation.ts). Design principles:
 * - Structural mistakes at the top level (broken `site`, root not an
 *   object, wrong types) FAIL the parse → the loader keeps serving the
 *   last known good copy and `npm run validate` prints precise paths.
 * - Per-item collections (popup notices, content categories) use loose
 *   item schemas and are quarantined individually in validation.ts, so
 *   one bad item never breaks the whole website.
 * - Optional values get sensible defaults.
 */
import { z } from "zod";

export const biTextSchema = z.object({
  bn: z.string().nullish(),
  en: z.string().nullish(),
});

const ctaSchema = z.object({
  label: biTextSchema,
  href: z.string(),
  external: z.boolean().optional(),
});

const sectionItemSchema = z.object({
  id: z.string().optional(),
  icon: z.string().optional(),
  title: biTextSchema,
  description: biTextSchema.optional(),
  href: z.string().optional(),
});

const timelineItemSchema = z.object({
  id: z.string().optional(),
  label: biTextSchema.nullish(),
  icon: z.string().optional(),
  title: biTextSchema,
  description: biTextSchema.nullish(),
});

const homeSectionSchema = z.object({
  id: z.string().optional(),
  type: z.string().optional(),
  enabled: z.boolean().optional(),
  title: biTextSchema.optional(),
  subtitle: biTextSchema.optional(),
  body: biTextSchema.optional(),
  image: z.string().nullish(),
  cta: ctaSchema.nullish(),
  ctaSecondary: ctaSchema.nullish(),
  items: z.array(sectionItemSchema).optional(),
  limit: z.number().int().positive().optional(),
});

const landingSectionSchema = homeSectionSchema.extend({
  paragraphs: z.array(biTextSchema).optional(),
  imageSide: z.enum(["left", "right"]).optional(),
  timelineItems: z.array(timelineItemSchema).optional(),
});

export const landingPageSchema = z.object({
  title: biTextSchema,
  subtitle: biTextSchema.optional(),
  description: biTextSchema.optional(),
  heroImage: z.string().nullish(),
  sections: z.array(landingSectionSchema).catch([]),
});

const faqItemSchema = z.object({
  id: z.string().optional(),
  category: biTextSchema.nullish(),
  question: biTextSchema,
  answer: biTextSchema,
});

const faqPageSchema = landingPageSchema.extend({
  items: z.array(faqItemSchema).catch([]),
});

const policySectionSchema = z.object({
  id: z.string().optional(),
  heading: biTextSchema,
  body: biTextSchema,
});

export const policyPageSchema = z.object({
  title: biTextSchema,
  updated: z.string().nullish(),
  description: biTextSchema.optional(),
  sections: z.array(policySectionSchema).catch([]),
});

const categorySchema = z.object({
  id: z.string().optional(),
  name: biTextSchema.optional(),
  description: biTextSchema.optional(),
  icon: z.string().optional(),
  color: z.string().optional(),
  image: z.string().nullish(),
  order: z.number().optional(),
  active: z.boolean().optional(),
});

/**
 * Popup items are validated loosely here (strings, not enums) so one
 * malformed notice is quarantined in validation.ts with a clear
 * diagnostic instead of failing the whole document.
 */
const popupNoticeSchema = z.object({
  id: z.string().optional(),
  enabled: z.boolean().optional(),
  type: z.string().optional(),
  priority: z.number().optional(),
  startAt: z.string().nullish(),
  endAt: z.string().nullish(),
  displayFrequency: z.string().optional(),
  intervalHours: z.number().nullish(),
  maxShowCount: z.number().nullish(),
  showOn: z.array(z.string()).optional(),
  excludeRoutes: z.array(z.string()).optional(),
  dismissible: z.boolean().optional(),
  delaySeconds: z.number().optional(),
  autoCloseSeconds: z.number().nullish(),
  title: biTextSchema.optional(),
  message: biTextSchema.optional(),
  image: z.string().nullish(),
  button: z
    .object({
      enabled: z.boolean().optional(),
      label: biTextSchema.optional(),
      url: z.string().optional(),
    })
    .nullish(),
});

const navItemSchema: z.ZodType<{ id?: string; label?: { bn?: string | null; en?: string | null }; href?: string; children?: { id?: string; label?: { bn?: string | null; en?: string | null }; href?: string }[] }> = z.object({
  id: z.string().optional(),
  label: biTextSchema.optional(),
  href: z.string().optional(),
  children: z.lazy(() => z.array(navItemSchema).optional()),
});

export const contentSchema = z.object({
  $schemaVersion: z.number().default(1),
  site: z.object({
    name: z.string().default("KANDOLOGY"),
    nameBn: z.string().default("কাণ্ডোলজি"),
    url: z.string().default(""),
    tagline: biTextSchema.optional(),
    defaultLanguage: z.enum(["bn", "en"]).default("bn"),
    languages: z.array(z.enum(["bn", "en"])).default(["bn", "en"]),
    contactEmail: z.string().nullish(),
  }),
  branding: z.object({
    logo: z.string().default(""),
    logoAlt: biTextSchema.optional(),
    coverImages: z.array(z.string()).default([]),
    colors: z.record(z.string(), z.string()).default({}),
  }),
  languages: z
    .array(
      z.object({
        code: z.enum(["bn", "en"]),
        label: z.string().default("বাংলা"),
        htmlLang: z.string().default("bn-BD"),
        direction: z.enum(["ltr", "rtl"]).default("ltr"),
      }),
    )
    .catch([]),
  navigation: z
    .object({
      main: z.array(navItemSchema).catch([]),
    })
    .optional(),
  homepage: z
    .object({
      sections: z.array(homeSectionSchema).catch([]),
    })
    .optional(),
  pages: z
    .object({
      about: landingPageSchema.optional(),
      story: landingPageSchema.optional(),
      purpose: landingPageSchema.optional(),
      mission: landingPageSchema.optional(),
      vision: landingPageSchema.optional(),
      categories: landingPageSchema.optional(),
      philosophy: landingPageSchema.optional(),
      values: landingPageSchema.optional(),
      community: landingPageSchema.optional(),
      faq: faqPageSchema.optional(),
      contact: landingPageSchema.optional(),
    })
    .optional(),
  policies: z
    .object({
      privacy: policyPageSchema.optional(),
      terms: policyPageSchema.optional(),
    })
    .optional(),
  categories: z.array(categorySchema).catch([]),
  theme: z
    .object({
      modeControl: z
        .object({
          enabled: z.boolean().default(true),
          defaultMode: z.enum(["light", "dark"]).default("light"),
          availableModes: z.array(z.enum(["light", "dark"])).default(["light", "dark"]),
          showToggle: z.boolean().default(true),
          allowUserPreference: z.boolean().default(true),
          respectSystemPreference: z.boolean().default(true),
        })
        .prefault({}),
    })
    .prefault({}),
  popupNotices: z
    .object({
      enabled: z.boolean().default(true),
      items: z.array(popupNoticeSchema).catch([]),
    })
    .optional(),
  maintenance: z
    .object({
      enabled: z.boolean().default(false),
      mode: z.enum(["full", "limited"]).default("full"),
      showToVisitors: z.boolean().default(true),
      allowSearchEngines: z.boolean().default(false),
      startAt: z.string().nullish(),
      endAt: z.string().nullish(),
      title: biTextSchema.optional(),
      message: biTextSchema.optional(),
      logo: z.string().default(""),
      coverImage: z.string().default(""),
      showCountdown: z.boolean().default(false),
      estimatedEndTime: z.string().nullish(),
      showSocialLinks: z.boolean().default(true),
      showContact: z.boolean().default(true),
    })
    .optional(),
  socialLinks: z
    .array(
      z.object({
        id: z.string().optional(),
        platform: z.string().optional(),
        url: z.string().optional(),
        icon: z.string().optional(),
      }),
    )
    .catch([]),
  contact: z
    .object({
      email: z.string().default(""),
      phone: z.string().nullish(),
      address: biTextSchema.nullish(),
      responseTime: biTextSchema.optional(),
      facebookPage: z.string().nullish(),
    })
    .optional(),
  seo: z
    .object({
      defaultTitle: biTextSchema.optional(),
      titleTemplate: biTextSchema.optional(),
      defaultDescription: biTextSchema.optional(),
      keywords: z
        .object({
          bn: z.array(z.string()).catch([]),
          en: z.array(z.string()).catch([]),
        })
        .optional(),
      ogImage: z.string().default(""),
      twitterHandle: z.string().nullish(),
      organization: z
        .object({
          name: z.string().default("KANDOLOGY"),
          legalName: z.string().optional(),
          logo: z.string().default(""),
          url: z.string().default(""),
          sameAs: z.array(z.string()).catch([]),
        })
        .optional(),
    })
    .optional(),
  footer: z
    .object({
      about: biTextSchema.optional(),
      columns: z
        .array(
          z.object({
            id: z.string().optional(),
            title: biTextSchema.optional(),
            links: z
              .array(z.object({ label: biTextSchema.optional(), href: z.string() }))
              .catch([]),
          }),
        )
        .catch([]),
      copyright: biTextSchema.optional(),
      note: biTextSchema.nullish(),
    })
    .optional(),
  ui: z
    .object({
      bn: z.record(z.string(), z.string()).catch({}),
      en: z.record(z.string(), z.string()).catch({}),
    })
    .optional(),
});

export type RawContent = z.infer<typeof contentSchema>;
