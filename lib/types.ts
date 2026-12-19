/**
 * KANDOLOGY central content types — Premium Brand Landing Website.
 *
 * These interfaces mirror the structure of /data/kandology.json — the
 * single source of truth for every piece of editable website content.
 * All user-visible text is bilingual: { bn, en }, Bangla default.
 *
 * NOTE: This project deliberately contains NO news/article structures
 * (see the project scope restrictions). Content Categories describe the
 * brand's content themes for visitors — they are not an article system.
 */

export type Lang = "bn" | "en";

export const LANGS: Lang[] = ["bn", "en"];
export const DEFAULT_LANG: Lang = "bn";

/** A bilingual text value. Both keys are optional; rendering falls back gracefully. */
export interface BiText {
  bn?: string | null;
  en?: string | null;
}

/* ---------- Site-level ---------- */

export interface SiteInfo {
  name: string;
  nameBn: string;
  url: string;
  tagline: BiText;
  defaultLanguage: Lang;
  languages: Lang[];
  contactEmail?: string | null;
}

export interface Branding {
  logo: string;
  logoAlt: BiText;
  coverImages: string[];
  colors: Record<string, string>;
}

export interface LanguageConfig {
  code: Lang;
  label: string;
  htmlLang: string;
  direction: "ltr" | "rtl";
}

export interface CtaLink {
  label: BiText;
  href: string;
  external?: boolean;
}

export interface NavItem {
  id: string;
  label: BiText;
  href?: string;
  children?: NavItem[];
}

export interface NavigationConfig {
  main: NavItem[];
}

/* ---------- Homepage sections ---------- */

export type HomeSectionType =
  | "hero"
  | "intro"
  | "whatIs"
  | "storyPreview"
  | "purposeVision"
  | "missionHighlights"
  | "coverage"
  | "why"
  | "philosophy"
  | "values"
  | "community"
  | "social"
  | "faqPreview"
  | "finalCta";

export interface SectionItem {
  id?: string;
  icon?: string;
  title: BiText;
  description?: BiText;
  /** Optional target link — renderers turn the item into a link card. */
  href?: string;
}

export interface HomeSection {
  id: string;
  type: HomeSectionType;
  enabled: boolean;
  title?: BiText;
  subtitle?: BiText;
  body?: BiText;
  image?: string | null;
  cta?: CtaLink | null;
  /** Secondary hero call-to-action. */
  ctaSecondary?: CtaLink | null;
  items?: SectionItem[];
  limit?: number;
}

/* ---------- Landing pages ---------- */

export type LandingSectionType =
  | "hero"
  | "richText"
  | "features"
  | "imageText"
  | "values"
  | "quote"
  | "steps"
  | "timeline"
  | "categories"
  | "faq"
  | "contact"
  | "social"
  | "cta";

export interface TimelineItem {
  id?: string;
  /** Editable era label (e.g. "অধ্যায় ০১") — deliberately NOT a date. */
  label?: BiText | null;
  icon?: string;
  title: BiText;
  description?: BiText | null;
}

export interface LandingSection {
  id: string;
  type: LandingSectionType;
  enabled?: boolean;
  title?: BiText;
  subtitle?: BiText;
  body?: BiText;
  paragraphs?: BiText[];
  image?: string | null;
  imageSide?: "left" | "right";
  cta?: CtaLink | null;
  items?: SectionItem[];
  timelineItems?: TimelineItem[];
}

export interface LandingPage {
  title: BiText;
  subtitle?: BiText;
  description?: BiText;
  heroImage?: string | null;
  sections: LandingSection[];
}

export type PageKey =
  | "about"
  | "story"
  | "purpose"
  | "mission"
  | "vision"
  | "categories"
  | "philosophy"
  | "values"
  | "community"
  | "faq"
  | "contact";

export interface FaqItem {
  id: string;
  /** Optional grouping label (bilingual) — the FAQ page groups by it. */
  category?: BiText | null;
  question: BiText;
  answer: BiText;
}

export interface FaqPage extends LandingPage {
  items?: FaqItem[];
}

/* ---------- Legal policy pages ---------- */

export interface PolicySection {
  id: string;
  heading: BiText;
  body: BiText;
}

export interface PolicyPage {
  title: BiText;
  updated: string | null;
  description?: BiText;
  sections: PolicySection[];
}

export type PolicyKey = "privacy" | "terms";

/* ---------- Content categories (brand information, NOT articles) ---------- */

export interface ContentCategory {
  id: string;
  name: BiText;
  description: BiText;
  icon: string;
  color?: string;
  image?: string | null;
  order: number;
  active: boolean;
}

/* ---------- Popup notices ---------- */

export type PopupFrequency = "once" | "session" | "every-visit" | "daily" | "interval";
export type PopupType = "announcement" | "important" | "promotional" | "maintenance";

export interface PopupButton {
  enabled: boolean;
  label: BiText;
  url: string;
}

export interface PopupNotice {
  id: string;
  enabled: boolean;
  type: PopupType;
  priority: number;
  startAt: string | null;
  endAt: string | null;
  displayFrequency: PopupFrequency;
  intervalHours?: number;
  maxShowCount?: number | null;
  /** Route targeting: "all", "home", page aliases, or "/route" prefixes. */
  showOn: string[];
  /** Routes where the popup must NEVER appear (same vocabulary as showOn). */
  excludeRoutes?: string[];
  dismissible: boolean;
  delaySeconds?: number;
  autoCloseSeconds?: number | null;
  title: BiText;
  message: BiText;
  image?: string | null;
  button?: PopupButton | null;
}

export interface PopupNoticesConfig {
  enabled: boolean;
  items: PopupNotice[];
}

/* ---------- Maintenance mode ---------- */

export interface MaintenanceConfig {
  enabled: boolean;
  /** full = block everything; limited = block content pages but keep contact/legal pages reachable. */
  mode: "full" | "limited";
  showToVisitors: boolean;
  allowSearchEngines: boolean;
  startAt: string | null;
  endAt: string | null;
  title: BiText;
  message: BiText;
  logo: string;
  coverImage: string;
  showCountdown: boolean;
  estimatedEndTime: string | null;
  showSocialLinks: boolean;
  showContact: boolean;
}

/* ---------- Social, contact, SEO, footer, UI ---------- */

export interface SocialLink {
  id: string;
  platform: string;
  url: string;
  icon: string;
}

export interface ContactConfig {
  email: string;
  phone?: string | null;
  address?: BiText | null;
  responseTime: BiText;
  facebookPage?: string | null;
}

export interface SeoConfig {
  defaultTitle: BiText;
  titleTemplate: BiText;
  defaultDescription: BiText;
  keywords: { bn?: string[]; en?: string[] };
  ogImage: string;
  twitterHandle?: string | null;
  organization: {
    name: string;
    legalName?: string;
    logo: string;
    url: string;
    sameAs: string[];
  };
}

export interface FooterLink {
  label: BiText;
  href: string;
}

export interface FooterColumn {
  id: string;
  title: BiText;
  links: FooterLink[];
}

export interface FooterConfig {
  about: BiText;
  columns: FooterColumn[];
  copyright: BiText;
  note?: BiText | null;
}

export type UiStrings = Record<string, string>;

/**
 * The complete central content model. Everything on the website is
 * rendered from this object, loaded and validated from
 * /data/kandology.json (see lib/content.ts + lib/schema.ts).
 */
export interface ThemeModeControl {
  enabled?: boolean;
  defaultMode?: "light" | "dark";
  availableModes?: Array<"light" | "dark">;
  showToggle?: boolean;
  allowUserPreference?: boolean;
  respectSystemPreference?: boolean;
}

export interface Content {
  $schemaVersion: number;
  site: SiteInfo;
  branding: Branding;
  languages: LanguageConfig[];
  navigation: NavigationConfig;
  homepage: { sections: HomeSection[] };
  pages: Record<PageKey, LandingPage | FaqPage>;
  policies: Record<PolicyKey, PolicyPage>;
  categories: ContentCategory[];
  popupNotices: PopupNoticesConfig;
  maintenance: MaintenanceConfig;
  theme: { modeControl: ThemeModeControl };
  socialLinks: SocialLink[];
  contact: ContactConfig;
  seo: SeoConfig;
  footer: FooterConfig;
  ui: { bn: UiStrings; en: UiStrings };
}
