import type { Content, Lang, UiStrings } from "./types";
import { safeParseDate, langLocale } from "./utils";

/** Narrow an unknown route param to Lang. */
export function isLang(value: string | undefined | null | string[]): value is Lang {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "bn" || v === "en";
}

/**
 * Pick the requested language out of a bilingual value, falling back to
 * the other language when the requested one is missing/empty. Returns ""
 * when neither exists — callers render empty state gracefully.
 */
export function pickText(value: { bn?: string | null; en?: string | null } | null | undefined, lang: Lang): string {
  if (!value) return "";
  const primary = value[lang];
  if (typeof primary === "string" && primary.trim()) return primary;
  const fallback = lang === "bn" ? value.en : value.bn;
  return typeof fallback === "string" && fallback.trim() ? fallback : "";
}

/** Turn a language-relative path ("/about") into a localized one ("/bn/about"). */
export function localizedPath(path: string, lang: Lang): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (/^\/(bn|en)(\/|$|\?)/.test(clean)) return clean;
  return `/${lang}${clean === "/" ? "" : clean}`;
}

/** Strip the language prefix from a localized path ("/bn/about" → "/about"). */
export function stripLangPrefix(pathname: string): string {
  return pathname.replace(/^\/(bn|en)(?=\/|$)/, "") || "/";
}

/**
 * Merge UI strings: requested language wins, the other language fills
 * missing keys so no label is ever untranslated.
 */
export function getUiStrings(content: Content, lang: Lang): UiStrings {
  const other: Lang = lang === "bn" ? "en" : "bn";
  return { ...(content.ui?.[other] ?? {}), ...(content.ui?.[lang] ?? {}) };
}

/** Look up a UI string with a hard fallback so missing keys never crash. */
export function t(strings: UiStrings | undefined, key: string, fallback?: string): string {
  const value = strings?.[key];
  if (typeof value === "string" && value.trim()) return value;
  if (typeof fallback === "string") return fallback;
  return key;
}

const DHAKA_TZ = "Asia/Dhaka";

/** Long date ("১৫ ডিসেম্বর ২০২৬" / "15 December 2026") in Bangladesh time. */
export function formatDate(iso: string | null | undefined, lang: Lang, timeZone: string = DHAKA_TZ): string {
  const ts = safeParseDate(iso);
  if (ts === null) return "";
  try {
    return new Intl.DateTimeFormat(langLocale(lang), { dateStyle: "long", timeZone }).format(new Date(ts));
  } catch {
    return "";
  }
}

/** Date + time for meta areas. */
export function formatDateTime(iso: string | null | undefined, lang: Lang, timeZone: string = DHAKA_TZ): string {
  const ts = safeParseDate(iso);
  if (ts === null) return "";
  try {
    return new Intl.DateTimeFormat(langLocale(lang), {
      dateStyle: "long",
      timeStyle: "short",
      timeZone,
    }).format(new Date(ts));
  } catch {
    return "";
  }
}
