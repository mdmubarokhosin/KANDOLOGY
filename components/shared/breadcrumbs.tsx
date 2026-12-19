import Link from "next/link";
import { localizedPath } from "@/lib/localization";
import { cn } from "@/lib/utils";
import type { Lang } from "@/lib/types";

export interface BreadcrumbEntry {
  label: string;
  /** Language-relative path; omit for the current page. */
  href?: string;
}

/**
 * KANDOLOGY breadcrumb trail — a centred chip strip that matches the
 * brand's card language (rounded chips, token colours, Bootstrap Icon
 * separators). The current page is a filled primary chip; ancestors are
 * quiet chips that fill on hover. Long labels truncate gracefully and
 * the strip wraps on narrow screens.
 */
export function Breadcrumbs({ lang, items }: { lang: Lang; items: BreadcrumbEntry[] }) {
  const homeLabel = lang === "bn" ? "হোম" : "Home";

  const chipBase =
    "inline-flex max-w-[11rem] items-center gap-1.5 truncate rounded-full px-3 py-1 text-xs font-medium transition-colors sm:max-w-[14rem]";
  const ancestorChip = cn(chipBase, "text-muted-foreground hover:bg-accent hover:text-foreground");
  const currentChip = cn(chipBase, "border border-primary/30 bg-primary/10 text-primary");

  return (
    <nav aria-label={lang === "bn" ? "ব্রেডক্রাম্ব" : "Breadcrumb"} className="container max-w-5xl pt-6">
      <ol className="flex flex-wrap items-center justify-center gap-1.5">
        <li>
          <Link href={`/${lang}`} className={ancestorChip} title={homeLabel}>
            <i className="bi bi-house-door text-sm" aria-hidden="true" />
            <span className="truncate">{homeLabel}</span>
          </Link>
        </li>
        {items.map((item, i) => {
          const isLast = i === items.length - 1;
          return (
            <li key={i} className="flex min-w-0 items-center gap-1.5">
              <i className="bi bi-chevron-right text-[10px] text-muted-foreground/50 rtl:rotate-180" aria-hidden="true" />
              {item.href && !isLast ? (
                <Link href={localizedPath(item.href, lang)} className={ancestorChip} title={item.label}>
                  <span className="truncate">{item.label}</span>
                </Link>
              ) : (
                <span className={currentChip} aria-current="page" title={item.label}>
                  <i className="bi bi-bookmark-star text-sm" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
