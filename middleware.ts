/**
 * KANDOLOGY server-side route control (Next.js Node.js middleware).
 *
 * 1. MAINTENANCE ENFORCEMENT — when kandology.json enables maintenance,
 *    every public route (homepage, news listing, category pages, DIRECT
 *    article URLs, feeds…) is answered from the server with HTTP 503 and
 *    a full maintenance page. This is a real server-side block, not a
 *    CSS-only overlay. Search engines get noindex headers.
 * 2. Owner bypass — a signed HttpOnly cookie, obtained from
 *    /api/maintenance/bypass with the MAINTENANCE_BYPASS_SECRET env var.
 *    Visitors can never bypass; the secret never appears in JSON or
 *    client bundles.
 * 3. Language routing — "/" redirects to the default language (/bn) and
 *    unprefixed paths are redirected under /bn.
 */
import { NextResponse, type NextRequest } from "next/server";
import { getContent } from "./lib/content";
import {
  isMaintenanceActive,
  maintenanceBlocksPath,
  isValidBypassValue,
  isValidBypassSecret,
  BYPASS_COOKIE_NAME,
} from "./lib/maintenance";
import { buildMaintenanceHtml } from "./lib/maintenance-html";
import type { Lang } from "./lib/types";

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/static|_next/image|_next/webpack|_next/dev|favicon.ico).*)"],
};

/** Paths that must stay reachable even during full maintenance. */
const ALWAYS_ALLOWED: RegExp[] = [
  /^\/_next\//,
  /^\/favicon/,
  /^\/icon/,
  /^\/apple-icon/,
  /^\/robots\.txt$/,
  /^\/api\/maintenance\/bypass$/,
  /^\/api\/health$/,
];

function langFromPath(pathname: string): Lang {
  return pathname.startsWith("/en") ? "en" : "bn";
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (ALWAYS_ALLOWED.some((re) => re.test(pathname))) {
    return NextResponse.next();
  }

  const content = getContent();
  const maintenance = content?.maintenance ?? null;

  /* ---------------- Maintenance enforcement ---------------- */
  if (isMaintenanceActive(maintenance)) {
    const headerSecret = request.headers.get("x-maintenance-secret") ?? undefined;
    const cookieBypass = request.cookies.get(BYPASS_COOKIE_NAME)?.value;
    const bypassed =
      isValidBypassValue(cookieBypass, process.env.MAINTENANCE_BYPASS_SECRET) ||
      isValidBypassSecret(headerSecret, process.env.MAINTENANCE_BYPASS_SECRET);

    if (!bypassed && maintenance!.showToVisitors && maintenanceBlocksPath(maintenance!, pathname)) {
      const lang = langFromPath(pathname);
      const headers: Record<string, string> = {
        "Cache-Control": "no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow",
        "Retry-After": "3600",
      };

      if (pathname.startsWith("/api/")) {
        return new NextResponse(
          JSON.stringify({ maintenance: true, status: 503, message: "Site is under maintenance" }),
          { status: 503, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } },
        );
      }
      return new NextResponse(
        buildMaintenanceHtml(maintenance!, {
          lang,
          siteName: content!.site.name,
          siteNameBn: content!.site.nameBn,
          contactEmail: content!.contact?.email,
          socialLinks: content!.socialLinks ?? [],
        }),
        { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", ...headers } },
      );
    }

    if (!maintenance!.allowSearchEngines) {
      const response = NextResponse.next();
      response.headers.set("X-Robots-Tag", "noindex, nofollow");
      return response;
    }
  }

  /* ---------------- Language routing ---------------- */
  if (pathname === "/" || pathname === "") {
    // Honour the visitor's saved language preference (cookie set by the
    // language switcher); otherwise fall back to the site default.
    const preferred = request.cookies.get("kdl_lang")?.value;
    const target =
      preferred === "en" || preferred === "bn"
        ? preferred
        : content?.site.defaultLanguage ?? "bn";
    const url = request.nextUrl.clone();
    url.pathname = `/${target}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  const isApiOrSitemap = pathname.startsWith("/api/") || pathname === "/sitemap.xml";
  if (!pathname.startsWith("/bn/") && pathname !== "/bn" && !pathname.startsWith("/en/") && pathname !== "/en" && !isApiOrSitemap) {
    const url = request.nextUrl.clone();
    url.pathname = `/${content?.site.defaultLanguage ?? "bn"}${pathname}`;
    url.search = search;
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}
