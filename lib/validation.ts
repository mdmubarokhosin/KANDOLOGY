/**
 * KANDOLOGY content validation (Zod-powered).
 *
 * Validates data/kandology.json before rendering. Design goals:
 * - Structural mistakes fail the Zod parse with precise paths; the
 *   content loader then keeps serving the last known good copy, so the
 *   site never goes blank.
 * - Per-item collections (popup notices, content categories) are
 *   QUARANTINED individually with diagnostics — one malformed item
 *   never crashes the website.
 * - Every problem produces a useful diagnostic (path + message),
 *   logged server-side and reported by `npm run validate`.
 */
import { contentSchema } from "./schema";
import type {
  Content,
  ContentCategory,
  HomeSection,
  HomeSectionType,
  LandingSection,
  LandingSectionType,
  Lang,
  MaintenanceConfig,
  PolicyPage,
  PopupFrequency,
  PopupNotice,
  PopupType,
} from "./types";

export interface ValidationIssue {
  path: string;
  message: string;
  severity: "error" | "warning";
}

export interface ValidationResult {
  content: Content | null;
  issues: ValidationIssue[];
}

const POPUP_FREQUENCIES: PopupFrequency[] = ["once", "session", "every-visit", "daily", "interval"];
const POPUP_TYPES: PopupType[] = ["announcement", "important", "promotional", "maintenance"];
const HOME_SECTION_TYPES: HomeSectionType[] = [
  "hero",
  "intro",
  "whatIs",
  "storyPreview",
  "purposeVision",
  "missionHighlights",
  "coverage",
  "why",
  "philosophy",
  "values",
  "community",
  "social",
  "faqPreview",
  "finalCta",
];
const LANDING_SECTION_TYPES: LandingSectionType[] = [
  "hero",
  "richText",
  "features",
  "imageText",
  "values",
  "quote",
  "steps",
  "timeline",
  "categories",
  "faq",
  "contact",
  "social",
  "cta",
];

function issue(path: string, message: string, severity: "error" | "warning" = "error"): ValidationIssue {
  return { path, message, severity };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/** Format issues for server logs / CLI output. */
export function formatIssues(issues: ValidationIssue[]): string {
  if (issues.length === 0) return "No content issues found.";
  return issues.map((i) => `  [${i.severity.toUpperCase()}] ${i.path} — ${i.message}`).join("\n");
}

function zodPath(path: (string | number)[]): string {
  return path.length === 0 ? "$" : path.map((p) => (typeof p === "number" ? `[${p}]` : `.${p}`)).join("").replace(/^\./, "$.");
}

/* ------------------------------------------------------------------ */
/* Popup quarantine                                                    */
/* ------------------------------------------------------------------ */

function buildPopup(path: string, raw: Record<string, unknown>, issues: ValidationIssue[]): PopupNotice | null {
  const id = asString(raw.id);
  if (!id) {
    issues.push(issue(`${path}.id`, "Popup notice is missing an id. Notice excluded."));
    return null;
  }

  const frequencyRaw = asString(raw.displayFrequency) ?? "";
  if (!POPUP_FREQUENCIES.includes(frequencyRaw as PopupFrequency)) {
    issues.push(issue(`${path}.displayFrequency`, `Popup "${id}" has invalid displayFrequency "${frequencyRaw}" (expected once|session|every-visit|daily|interval). Notice excluded.`));
    return null;
  }
  const frequency = frequencyRaw as PopupFrequency;

  const typeRaw = asString(raw.type) ?? "announcement";
  const type = (POPUP_TYPES.includes(typeRaw as PopupType) ? typeRaw : "announcement") as PopupType;
  if (!POPUP_TYPES.includes(typeRaw as PopupType)) {
    issues.push(issue(`${path}.type`, `Popup "${id}" has unknown type "${typeRaw}". Falling back to "announcement".`, "warning"));
  }

  const title = isObject(raw.title) ? (raw.title as PopupNotice["title"]) : {};
  const message = isObject(raw.message) ? (raw.message as PopupNotice["message"]) : {};
  const hasTitle = Boolean((title.bn ?? "").trim() || (title.en ?? "").trim());
  const hasMessage = Boolean((message.bn ?? "").trim() || (message.en ?? "").trim());
  if (!hasTitle && !hasMessage) {
    issues.push(issue(`${path}.title`, `Popup "${id}" has neither a title nor a message. Notice excluded.`, "warning"));
    return null;
  }

  for (const key of ["startAt", "endAt"] as const) {
    const v = raw[key];
    if (typeof v === "string" && v && Number.isNaN(Date.parse(v))) {
      issues.push(issue(`${path}.${key}`, `Popup "${id}" has an unparseable ${key} ("${v}"). Schedule bound ignored.`, "warning"));
    }
  }

  const intervalHours = typeof raw.intervalHours === "number" && raw.intervalHours > 0 ? raw.intervalHours : undefined;
  if (frequency === "interval" && !intervalHours) {
    issues.push(issue(`${path}.intervalHours`, `Popup "${id}" uses "interval" frequency without a positive intervalHours. Falling back to 24 hours.`, "warning"));
  }

  const showOn = Array.isArray(raw.showOn) ? raw.showOn.filter((s): s is string => typeof s === "string" && s.trim().length > 0) : [];
  if (showOn.length === 0) {
    issues.push(issue(`${path}.showOn`, `Popup "${id}" has an empty showOn list; defaulting to ["all"].`, "warning"));
  }

  const maxShowCount = typeof raw.maxShowCount === "number" && raw.maxShowCount > 0 ? Math.floor(raw.maxShowCount) : null;
  const delaySeconds = typeof raw.delaySeconds === "number" && raw.delaySeconds >= 0 ? raw.delaySeconds : 2;
  const autoCloseSeconds = typeof raw.autoCloseSeconds === "number" && raw.autoCloseSeconds > 0 ? raw.autoCloseSeconds : null;
  const buttonRaw = isObject(raw.button) ? raw.button : null;
  const buttonUrl = buttonRaw ? asString(buttonRaw.url) : null;

  return {
    id,
    enabled: raw.enabled !== false,
    type,
    priority: typeof raw.priority === "number" ? raw.priority : 100,
    startAt: typeof raw.startAt === "string" ? raw.startAt : null,
    endAt: typeof raw.endAt === "string" ? raw.endAt : null,
    displayFrequency: frequency,
    intervalHours,
    maxShowCount,
    showOn: showOn.length ? showOn : ["all"],
    excludeRoutes: Array.isArray(raw.excludeRoutes)
      ? raw.excludeRoutes.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
      : undefined,
    dismissible: raw.dismissible !== false,
    delaySeconds,
    autoCloseSeconds,
    title,
    message,
    image: asString(raw.image),
    button:
      buttonRaw && buttonRaw.enabled === true && buttonUrl
        ? { enabled: true, label: isObject(buttonRaw.label) ? (buttonRaw.label as PopupNotice["title"]) : {}, url: buttonUrl }
        : null,
  };
}

/* ------------------------------------------------------------------ */
/* Category quarantine                                                 */
/* ------------------------------------------------------------------ */

function buildCategory(path: string, raw: Record<string, unknown>, issues: ValidationIssue[]): ContentCategory | null {
  const id = asString(raw.id);
  if (!id) {
    issues.push(issue(`${path}.id`, "Content category is missing an id. Category excluded."));
    return null;
  }
  const name = isObject(raw.name) ? (raw.name as ContentCategory["name"]) : {};
  const hasName = Boolean((name.bn ?? "").trim() || (name.en ?? "").trim());
  if (!hasName) {
    issues.push(issue(`${path}.name`, `Category "${id}" has no name in Bangla or English. Category excluded.`));
    return null;
  }
  const description = isObject(raw.description) ? (raw.description as ContentCategory["description"]) : {};
  if (!((description.bn ?? "").trim() || (description.en ?? "").trim())) {
    issues.push(issue(`${path}.description`, `Category "${id}" has no description.`, "warning"));
  }
  return {
    id,
    name,
    description,
    icon: asString(raw.icon) ?? "bi bi-star",
    color: asString(raw.color) ?? undefined,
    image: asString(raw.image),
    order: typeof raw.order === "number" ? raw.order : 0,
    active: raw.active !== false,
  };
}

/* ------------------------------------------------------------------ */
/* Root validation                                                     */
/* ------------------------------------------------------------------ */

export function validateContent(raw: unknown): ValidationResult {
  const issues: ValidationIssue[] = [];

  const parsed = contentSchema.safeParse(raw);
  if (!parsed.success) {
    for (const problem of parsed.error.issues) {
      issues.push(issue(zodPath(problem.path.filter((seg): seg is string | number => typeof seg === "string" || typeof seg === "number")), problem.message));
    }
    return { content: null, issues };
  }
  const data = parsed.data;

  /* ----- popup notices (quarantined individually) ----- */
  const popups: PopupNotice[] = [];
  const popupIds = new Set<string>();
  (data.popupNotices?.items ?? []).forEach((p, idx) => {
    const path = `popupNotices.items[${idx}]`;
    const popup = buildPopup(path, p as unknown as Record<string, unknown>, issues);
    if (!popup) return;
    if (popupIds.has(popup.id)) {
      issues.push(issue(`${path}.id`, `Duplicate popup id "${popup.id}". Duplicate excluded.`));
      return;
    }
    popupIds.add(popup.id);
    popups.push(popup);
  });

  /* ----- content categories (quarantined individually) ----- */
  const categories: ContentCategory[] = [];
  const categoryIds = new Set<string>();
  data.categories.forEach((c, idx) => {
    const path = `categories[${idx}]`;
    const category = buildCategory(path, c as unknown as Record<string, unknown>, issues);
    if (!category) return;
    if (categoryIds.has(category.id)) {
      issues.push(issue(`${path}.id`, `Duplicate category id "${category.id}". Duplicate excluded.`));
      return;
    }
    categoryIds.add(category.id);
    categories.push(category);
  });

  /* ----- homepage sections: unknown types degrade with a warning ----- */
  const homeSections: HomeSection[] = [];
  (data.homepage?.sections ?? []).forEach((s, idx) => {
    const path = `homepage.sections[${idx}]`;
    const sectionType = asString(s.type) ?? "richText";
    if (!HOME_SECTION_TYPES.includes(sectionType as HomeSectionType)) {
      issues.push(issue(`${path}.type`, `Unknown homepage section type "${sectionType}". Section skipped.`));
      return;
    }
    homeSections.push({
      id: s.id ?? `section-${idx}`,
      type: sectionType as HomeSectionType,
      enabled: s.enabled !== false,
      title: s.title,
      subtitle: s.subtitle,
      body: s.body,
      image: s.image ?? null,
      cta: s.cta ?? null,
      ctaSecondary: s.ctaSecondary ?? null,
      items: s.items,
      limit: s.limit,
    });
  });

  /* ----- landing pages: unknown section types degrade with a warning ----- */
  const pages = {} as Content["pages"];
  for (const key of ["about", "story", "purpose", "mission", "vision", "categories", "philosophy", "values", "community", "faq", "contact"] as const) {
    const page = data.pages?.[key];
    if (!page) {
      issues.push(issue(`pages.${key}`, `Landing page "${key}" is missing. The route will show an empty state.`, "warning"));
      pages[key] = { title: {}, sections: [] };
      continue;
    }
    const sections: LandingSection[] = [];
    (page.sections ?? []).forEach((s, idx) => {
      const path = `pages.${key}.sections[${idx}]`;
      const sectionType = asString(s.type) ?? "richText";
      if (!LANDING_SECTION_TYPES.includes(sectionType as LandingSectionType)) {
        issues.push(issue(`${path}.type`, `Unknown section type "${sectionType}" on page "${key}". Section skipped.`));
        return;
      }
      sections.push({
        id: s.id ?? `section-${idx}`,
        type: sectionType as LandingSectionType,
        enabled: s.enabled !== false,
        title: s.title,
        subtitle: s.subtitle,
        body: s.body,
        paragraphs: s.paragraphs,
        image: s.image ?? null,
        imageSide: s.imageSide,
        cta: s.cta ?? null,
        items: s.items,
        timelineItems: s.timelineItems,
      });
    });
    pages[key] = {
      title: page.title,
      subtitle: page.subtitle,
      description: page.description,
      heroImage: page.heroImage ?? null,
      sections,
      ...(key === "faq" && "items" in page ? { items: page.items } : {}),
    };
  }

  /* ----- maintenance ----- */
  const maintenance: MaintenanceConfig = {
    enabled: data.maintenance?.enabled ?? false,
    mode: data.maintenance?.mode ?? "full",
    showToVisitors: data.maintenance?.showToVisitors ?? true,
    allowSearchEngines: data.maintenance?.allowSearchEngines ?? false,
    startAt: data.maintenance?.startAt ?? null,
    endAt: data.maintenance?.endAt ?? null,
    title: data.maintenance?.title ?? {},
    message: data.maintenance?.message ?? {},
    logo: data.maintenance?.logo ?? "",
    coverImage: data.maintenance?.coverImage ?? "",
    showCountdown: data.maintenance?.showCountdown ?? false,
    estimatedEndTime: data.maintenance?.estimatedEndTime ?? null,
    showSocialLinks: data.maintenance?.showSocialLinks ?? true,
    showContact: data.maintenance?.showContact ?? true,
  };
  for (const key of ["startAt", "endAt", "estimatedEndTime"] as const) {
    const v = maintenance[key];
    if (v && Number.isNaN(Date.parse(v))) {
      issues.push(issue(`maintenance.${key}`, `Maintenance has an unparseable ${key} ("${v}"). Value ignored.`, "warning"));
    }
  }

  /* ----- language configs ----- */
  const languages =
    data.languages.length > 0
      ? data.languages
      : [
          { code: "bn" as Lang, label: "বাংলা", htmlLang: "bn-BD", direction: "ltr" as const },
          { code: "en" as Lang, label: "English", htmlLang: "en", direction: "ltr" as const },
        ];

  const content: Content = {
    $schemaVersion: data.$schemaVersion,
    site: {
      name: data.site.name,
      nameBn: data.site.nameBn,
      url: data.site.url.replace(/\/+$/, ""),
      tagline: data.site.tagline ?? {},
      defaultLanguage: data.site.defaultLanguage,
      languages: data.site.languages,
      contactEmail: data.site.contactEmail,
    },
    branding: {
      logo: data.branding.logo,
      logoAlt: data.branding.logoAlt ?? {},
      coverImages: data.branding.coverImages,
      colors: data.branding.colors,
    },
    languages,
    navigation: {
      main: (data.navigation?.main ?? []).filter((n) => Boolean(n.id)).map((n) => ({
        id: n.id ?? "",
        label: n.label ?? {},
        href: n.href,
        children: n.children?.filter((c) => Boolean(c.id)).map((c) => ({ id: c.id ?? "", label: c.label ?? {}, href: c.href })),
      })),
    },
    homepage: { sections: homeSections },
    pages,
    policies: {
      privacy: data.policies?.privacy
        ? {
            title: data.policies.privacy.title,
            updated: data.policies.privacy.updated ?? null,
            description: data.policies.privacy.description,
            sections: (data.policies.privacy.sections ?? []).map((s, i) => ({
              id: s.id ?? `section-${i}`,
              heading: s.heading,
              body: s.body,
            })),
          }
        : { title: {}, updated: null, sections: [] },
      terms: data.policies?.terms
        ? {
            title: data.policies.terms.title,
            updated: data.policies.terms.updated ?? null,
            description: data.policies.terms.description,
            sections: (data.policies.terms.sections ?? []).map((s, i) => ({
              id: s.id ?? `section-${i}`,
              heading: s.heading,
              body: s.body,
            })),
          }
        : { title: {}, updated: null, sections: [] },
    },
    categories,
    popupNotices: {
      enabled: data.popupNotices?.enabled ?? true,
      items: popups,
    },
    maintenance,
    theme: { modeControl: data.theme?.modeControl ?? {} },
    socialLinks: data.socialLinks
      .filter((s) => s.id && s.url)
      .map((s) => ({
        id: s.id ?? "",
        platform: s.platform ?? "",
        url: s.url ?? "",
        icon: s.icon ?? "bi bi-link-45deg",
      })),
    contact: {
      email: data.contact?.email ?? "",
      phone: data.contact?.phone ?? null,
      address: data.contact?.address ?? null,
      responseTime: data.contact?.responseTime ?? {},
      facebookPage: data.contact?.facebookPage ?? null,
    },
    seo: {
      defaultTitle: data.seo?.defaultTitle ?? {},
      titleTemplate: data.seo?.titleTemplate ?? {},
      defaultDescription: data.seo?.defaultDescription ?? {},
      keywords: data.seo?.keywords ?? {},
      ogImage: data.seo?.ogImage ?? "",
      twitterHandle: data.seo?.twitterHandle ?? null,
      organization: {
        name: data.seo?.organization?.name ?? "KANDOLOGY",
        legalName: data.seo?.organization?.legalName,
        logo: data.seo?.organization?.logo ?? "",
        url: data.seo?.organization?.url ?? "",
        sameAs: data.seo?.organization?.sameAs ?? [],
      },
    },
    footer: {
      about: data.footer?.about ?? {},
      columns: (data.footer?.columns ?? []).map((c, idx) => ({
        id: c.id ?? `col-${idx}`,
        title: c.title ?? {},
        links: c.links.filter((l) => l.href).map((l) => ({ label: l.label ?? {}, href: l.href })),
      })),
      copyright: data.footer?.copyright ?? {},
      note: data.footer?.note ?? null,
    },
    ui: {
      bn: data.ui?.bn ?? {},
      en: data.ui?.en ?? {},
    },
  };

  return { content, issues };
}

/** Legal policy lookup. */
export function getPolicy(content: Content, policyId: string): PolicyPage | null {
  const policies = content.policies;
  if (!isObject(policies)) return null;
  const policy = (policies as Record<string, unknown>)[policyId];
  if (!isObject(policy) || !Array.isArray(policy.sections)) return null;
  return policy as unknown as PolicyPage;
}
