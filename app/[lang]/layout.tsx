import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import localFont from "next/font/local";
import "bootstrap-icons/font/bootstrap-icons.css";
import "../globals.css";

import { getContent } from "@/lib/content";
import { isLang, getUiStrings, pickText } from "@/lib/localization";
import { buildPageMetadata } from "@/lib/seo";
import { isMaintenanceActive, isValidBypassValue, BYPASS_COOKIE_NAME } from "@/lib/maintenance";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { PopupNoticeManager } from "@/components/notices/popup-notice-manager";
import { MaintenanceScreen } from "@/components/maintenance/maintenance-screen";
import { ScrollToTop } from "@/components/shared/scroll-to-top";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { resolveThemeControl } from "@/lib/theme";
import type { HeaderData, FooterData } from "@/components/layout/slim-content";
import type { Lang } from "@/lib/types";

const notoSerifBengali = localFont({
  src: "../fonts/NotoSerifBengali-Variable.ttf",
  variable: "--font-noto-serif-bengali",
  display: "swap",
});

const inter = localFont({
  src: "../fonts/Inter-Variable.ttf",
  variable: "--font-inter",
  display: "swap",
});

export function generateStaticParams() {
  return [{ lang: "bn" }, { lang: "en" }];
}

export const dynamicParams = false;

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang: rawLang } = await params;
  const lang: Lang = isLang(rawLang) ? rawLang : "bn";
  const content = getContent();
  if (!content) {
    return { title: "KANDOLOGY", robots: { index: false } };
  }
  const title = pickText(content.seo.defaultTitle, lang) || content.site.name;
  return {
    ...buildPageMetadata({
      content,
      lang,
      basePath: "/",
      title,
      description: pickText(content.seo.defaultDescription, lang),
    }),
    title: {
      default: title,
      template: pickText(content.seo.titleTemplate, lang) || "%s | KANDOLOGY",
    },
  };
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  if (!isLang(rawLang)) {
    notFound();
  }
  const lang: Lang = rawLang;
  const content = getContent();

  if (!content) {
    // The central JSON is broken and no cached copy exists — fail loudly but cleanly.
    return (
      <html lang={lang} className={`${notoSerifBengali.variable} ${inter.variable}`}>
        <body className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
          <div className="max-w-md space-y-3">
            <i className="bi bi-exclamation-triangle text-3xl text-destructive" aria-hidden="true" />
            <h1 className="text-xl font-bold">Content configuration error</h1>
            <p className="text-sm text-muted-foreground">
              data/kandology.json could not be loaded or validated. Check the server logs and run{" "}
              <code className="rounded bg-secondary px-1.5 py-0.5 text-xs">npm run validate</code>.
            </p>
          </div>
        </body>
      </html>
    );
  }

  const ui = getUiStrings(content, lang);

  /* ----- Page-level maintenance guard (defense in depth; middleware is the primary enforcement) ----- */
  const cookieStore = await cookies();
  const bypassed = isValidBypassValue(cookieStore.get(BYPASS_COOKIE_NAME)?.value, process.env.MAINTENANCE_BYPASS_SECRET);
  const maintenanceOn =
    isMaintenanceActive(content.maintenance) && !bypassed && content.maintenance.showToVisitors !== false;

  if (maintenanceOn) {
    return (
      <html lang={lang} className={`${notoSerifBengali.variable} ${inter.variable}`}>
        <head>
          <meta name="robots" content="noindex, nofollow" />
        </head>
        <body>
          <MaintenanceScreen content={content} lang={lang} />
        </body>
      </html>
    );
  }

  /* Client components receive SLIM data only — never the full content object. */
  const headerData: HeaderData = {
    siteName: content.site.name,
    siteNameBn: content.site.nameBn,
    logo: content.branding.logo,
    logoAlt: content.branding.logoAlt,
    languages: content.languages,
    defaultLanguage: content.site.defaultLanguage,
    navigation: content.navigation.main,
    socialLinks: content.socialLinks,
  };
  const footerData: FooterData = {
    siteName: content.site.name,
    siteNameBn: content.site.nameBn,
    tagline: content.site.tagline,
    logo: content.branding.logo,
    logoAlt: content.branding.logoAlt,
    footer: content.footer,
    socialLinks: content.socialLinks,
    contactEmail: content.contact.email ?? "",
  };

  return (
    <html
      lang={lang}
      className={`${notoSerifBengali.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className={lang === "en" ? "min-h-screen bg-background text-foreground font-sans" : "min-h-screen bg-background text-foreground"}>
        <ThemeProvider control={resolveThemeControl(content.theme?.modeControl)}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
          >
            {ui.skipToContent}
          </a>
          <SiteHeader
            data={headerData}
            lang={lang}
            ui={ui}
            showThemeToggle={resolveThemeControl(content.theme?.modeControl).showToggle}
          />
          <main id="main-content">{children}</main>
          <ScrollToTop label={lang === "bn" ? "উপরে যান" : "Back to top"} />
          <SiteFooter data={footerData} lang={lang} />
          <PopupNoticeManager config={content.popupNotices} lang={lang} ui={ui} />
        </ThemeProvider>
      </body>
    </html>
  );
}
