"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationMenu, NavigationMenuContent, NavigationMenuItem, NavigationMenuLink, NavigationMenuList, NavigationMenuTrigger, navigationMenuTriggerStyle } from "@/components/ui/navigation-menu";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Separator } from "@/components/ui/separator";
import { LanguageSwitcher } from "./language-switcher";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BrandLogo } from "@/components/shared/brand-logo";
import { pickText, localizedPath } from "@/lib/localization";
import { isExternalUrl, cn } from "@/lib/utils";
import type { Lang, NavItem, UiStrings } from "@/lib/types";
import type { HeaderData } from "./slim-content";

interface SiteHeaderProps {
  data: HeaderData;
  lang: Lang;
  ui: UiStrings;
  /** Rendered from the central JSON theme config — hidden when the toggle is disabled. */
  showThemeToggle?: boolean;
}

function NavLabel({ item, lang }: { item: NavItem; lang: Lang }) {
  return pickText(item.label, lang);
}

/** Sticky global header: JSON-driven navigation, language + theme switchers, mobile sheet. */
export function SiteHeader({ data, lang, ui, showThemeToggle = true }: SiteHeaderProps) {
  const pathname = usePathname() || `/${lang}`;
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const facebook = data.socialLinks.find((s) => s.id === "facebook") ?? data.socialLinks[0];
  const logoAlt = pickText(data.logoAlt, lang) || data.siteName;

  const hrefFor = (item: NavItem): string | null => {
    if (!item.href) return null;
    if (isExternalUrl(item.href)) return item.href;
    return localizedPath(item.href, lang);
  };

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b transition-all duration-300",
        scrolled ? "border-border bg-background/90 shadow-lg backdrop-blur-xl" : "border-transparent bg-background/60 backdrop-blur-md",
      )}
    >
      <div className="container flex h-16 items-center gap-3">
        {/* Logo */}
        <Link href={`/${lang}`} className="flex shrink-0 items-center gap-2.5" aria-label={data.siteName}>
          <BrandLogo
            src={data.logo}
            alt={logoAlt}
            fallbackText={data.siteNameBn}
            width={132}
            height={34}
            className="h-8 w-auto md:h-9"
            priority
          />
        </Link>

        {/* Desktop navigation */}
        <div className="hidden flex-1 justify-center lg:flex">
          <NavigationMenu>
            <NavigationMenuList>
              {data.navigation.map((item) => {
                const href = hrefFor(item);
                if (item.children && item.children.length > 0) {
                  return (
                    <NavigationMenuItem key={item.id}>
                      <NavigationMenuTrigger className="bg-transparent data-[active]:bg-transparent data-[state=open]:bg-transparent">
                        <NavLabel item={item} lang={lang} />
                      </NavigationMenuTrigger>
                      <NavigationMenuContent>
                        <ul className="w-56 p-1.5">
                          {item.children.map((child) => {
                            const childHref = hrefFor(child);
                            if (!childHref) return null;
                            return (
                              <li key={child.id}>
                                <NavigationMenuLink
                                  asChild
                                  className="flex items-center rounded-md px-3 py-2 text-sm text-foreground/90 transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent"
                                >
                                  <Link href={childHref}>{pickText(child.label, lang)}</Link>
                                </NavigationMenuLink>
                              </li>
                            );
                          })}
                        </ul>
                      </NavigationMenuContent>
                    </NavigationMenuItem>
                  );
                }
                if (!href) return null;
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <NavigationMenuItem key={item.id}>
                    <NavigationMenuLink
                      asChild
                      active={active}
                      className={navigationMenuTriggerStyle() + " bg-transparent data-[active]:bg-transparent " + (active ? "text-primary" : "")}
                    >
                      <Link href={href} hrefLang={lang === "en" ? "en" : "bn-BD"}>
                        <NavLabel item={item} lang={lang} />
                      </Link>
                    </NavigationMenuLink>
                  </NavigationMenuItem>
                );
              })}
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        {/* Right actions */}
        <div className="ms-auto flex items-center gap-1">
          <LanguageSwitcher languages={data.languages} siteLanguages={data.defaultLanguage === "bn" ? ["bn", "en"] : ["en", "bn"]} lang={lang} labels={{ switch: ui.switchLanguage }} />
          {showThemeToggle && <ThemeToggle label={ui.switchTheme} />}
          {facebook && (
            <Button asChild size="sm" className="hidden md:inline-flex">
              <a href={facebook.url} target="_blank" rel="noopener noreferrer">
                <i className={cn("bi", facebook.icon)} aria-hidden="true" />
                {ui.followUs}
              </a>
            </Button>
          )}

          {/* Mobile menu */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label={ui.openMenu}>
                <i className="bi bi-list text-2xl" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex w-80 flex-col overflow-y-auto">
              <div className="flex items-center justify-between">
                <BrandLogo src={data.logo} alt={logoAlt} fallbackText={data.siteNameBn} width={120} height={32} className="h-8 w-auto" />
                <SheetClose asChild>
                  <Button variant="ghost" size="icon" aria-label={ui.closeMenu}>
                    <i className="bi bi-x-lg" aria-hidden="true" />
                  </Button>
                </SheetClose>
              </div>
              <nav className="mt-4 flex flex-1 flex-col gap-1" aria-label="Mobile">
                {data.navigation.map((item) => {
                  const href = hrefFor(item);
                  return (
                    <div key={item.id}>
                      {href && !item.children && (
                        <SheetClose asChild>
                          <Link
                            href={href}
                            className="flex items-center rounded-lg px-3 py-2.5 text-[15px] font-medium transition-colors hover:bg-accent"
                          >
                            {pickText(item.label, lang)}
                          </Link>
                        </SheetClose>
                      )}
                      {item.children && (
                        <>
                          <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {pickText(item.label, lang)}
                          </p>
                          {item.children.map((child) => {
                            const childHref = hrefFor(child);
                            if (!childHref) return null;
                            return (
                              <SheetClose asChild key={child.id}>
                                <Link
                                  href={childHref}
                                  className="flex items-center rounded-lg px-3 py-2.5 text-[15px] transition-colors hover:bg-accent"
                                >
                                  <i className="bi bi-chevron-right me-2 text-xs text-muted-foreground" aria-hidden="true" />
                                  {pickText(child.label, lang)}
                                </Link>
                              </SheetClose>
                            );
                          })}
                        </>
                      )}
                    </div>
                  );
                })}
              </nav>
              <Separator className="my-3" />
              <div className="flex items-center gap-2 pb-4">
                {showThemeToggle && <ThemeToggle label={ui.switchTheme} />}
                <LanguageSwitcher languages={data.languages} siteLanguages={data.defaultLanguage === "bn" ? ["bn", "en"] : ["en", "bn"]} lang={lang} labels={{ switch: ui.switchLanguage }} />
                {facebook && (
                  <Button asChild size="sm" className="ms-auto gap-2">
                    <a href={facebook.url} target="_blank" rel="noopener noreferrer">
                      <i className={cn("bi", facebook.icon)} aria-hidden="true" />
                      {ui.followUs}
                    </a>
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
