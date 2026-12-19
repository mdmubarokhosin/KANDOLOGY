import type {
  BiText,
  FooterConfig,
  LanguageConfig,
  Lang,
  NavItem,
  PopupNoticesConfig,
  SocialLink,
} from "@/lib/types";

/**
 * SLIM client-side content shapes.
 *
 * Client components must never receive the full Content object — these
 * interfaces carry exactly what the header, footer and popup manager
 * need, and nothing more.
 */

export interface HeaderData {
  siteName: string;
  siteNameBn: string;
  logo: string;
  logoAlt: BiText;
  languages: LanguageConfig[];
  defaultLanguage: Lang;
  navigation: NavItem[];
  socialLinks: SocialLink[];
}

export interface FooterData {
  siteName: string;
  siteNameBn: string;
  tagline: BiText;
  logo: string;
  logoAlt: BiText;
  footer: FooterConfig;
  socialLinks: SocialLink[];
  contactEmail: string;
}

export type { PopupNoticesConfig };
