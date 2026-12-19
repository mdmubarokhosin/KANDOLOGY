import Link from "next/link";
import { BrandLogo } from "@/components/shared/brand-logo";
import { pickText, localizedPath } from "@/lib/localization";
import { isExternalUrl, cn } from "@/lib/utils";
import type { Lang } from "@/lib/types";
import type { FooterData } from "./slim-content";

/**
 * JSON-driven footer. Deliberately kept on a dark navy surface in BOTH
 * themes (brand identity), so text colors are explicit, not token-based.
 */
export function SiteFooter({ data, lang }: { data: FooterData; lang: Lang }) {
  const logoAlt = pickText(data.logoAlt, lang) || data.siteName;
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-[#080F1D] text-white/80">
      <div className="container py-12 md:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] xl:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
          {/* Brand column */}
          <div className="space-y-4">
            <Link href={`/${lang}`} className="inline-flex items-center gap-2">
              <BrandLogo src={data.logo} alt={logoAlt} fallbackText={data.siteNameBn} width={140} height={36} className="h-9 w-auto" />
            </Link>
            {data.tagline && (
              <p className="font-bengali text-sm font-semibold text-[#F5B82E]">{pickText(data.tagline, lang)}</p>
            )}
            <p className="max-w-xs text-sm leading-7 text-white/60">{pickText(data.footer.about, lang)}</p>
            {data.contactEmail && (
              <a
                href={`mailto:${data.contactEmail}`}
                className="inline-flex items-center gap-2 text-sm text-[#F5B82E] hover:underline"
              >
                <i className="bi bi-envelope" aria-hidden="true" />
                {data.contactEmail}
              </a>
            )}
            <div className="flex gap-2 pt-1">
              {data.socialLinks.map((social) => (
                <a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.platform}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/70 transition-colors hover:border-[#F5B82E]/60 hover:text-[#F5B82E]"
                >
                  <i className={cn("bi", social.icon)} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Link columns */}
          {data.footer.columns.map((column) => (
            <nav key={column.id} aria-label={pickText(column.title, lang)}>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-white">
                {pickText(column.title, lang)}
              </h3>
              <ul className="space-y-2.5">
                {column.links.map((link) => {
                  const href = isExternalUrl(link.href) ? link.href : localizedPath(link.href, lang);
                  return (
                    <li key={`${column.id}-${href}`}>
                      <Link
                        href={href}
                        className="text-sm text-white/60 transition-colors hover:text-[#F5B82E]"
                      >
                        {pickText(link.label, lang)}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-center text-xs text-white/50 sm:flex-row sm:text-left">
          <p>{pickText(data.footer.copyright, lang).replace(/©\s*\d{4}/, `© ${year}`)}</p>
          {data.footer.note && <p className="font-en text-[11px] tracking-wide text-white/50">{pickText(data.footer.note, lang)}</p>}
        </div>
      </div>
    </footer>
  );
}
