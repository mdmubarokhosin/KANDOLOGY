"use client";

import { usePathname } from "next/navigation";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Lang, LanguageConfig } from "@/lib/types";
import { languageSwitchHref } from "./alternate-url-context";

interface LanguageSwitcherProps {
  languages: LanguageConfig[];
  /** Preferred display order of language codes. */
  siteLanguages: Lang[];
  lang: Lang;
  labels: { switch: string };
}

/** Persist the visitor's language preference (read by middleware on "/"). */
function rememberLanguage(code: Lang) {
  try {
    document.cookie = `kdl_lang=${code}; path=/; max-age=31536000; samesite=lax`;
  } catch {
    /* storage unavailable — preference simply is not remembered */
  }
}

/** Bilingual language switcher — preserves the current page where a translation exists. */
export function LanguageSwitcher({ languages, siteLanguages, lang, labels }: LanguageSwitcherProps) {
  const pathname = usePathname() || `/${lang}`;
  const switchTarget = (code: Lang): string => languageSwitchHref(code, pathname);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1.5" aria-label={labels.switch}>
          <i className="bi bi-globe2 text-base" aria-hidden="true" />
          <span className="hidden text-xs font-semibold sm:inline">
            {languages.find((l) => l.code === lang)?.label}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuLabel>{labels.switch}</DropdownMenuLabel>
        {siteLanguages.map((code) => {
          const cfg = languages.find((l) => l.code === code);
          return (
            <DropdownMenuItem
              key={code}
              asChild
              disabled={code === lang}
              className={cn(code === lang && "text-primary")}
            >
              <a
                href={switchTarget(code)}
                hrefLang={cfg?.htmlLang}
                aria-current={code === lang ? "true" : undefined}
                onClick={() => rememberLanguage(code)}
              >
                <i className={cn("bi me-1", code === "bn" ? "bi-translate" : "bi-globe")} aria-hidden="true" />
                {cfg?.label ?? code}
                {code === lang && <i className="bi bi-check2 ms-auto" aria-hidden="true" />}
              </a>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
