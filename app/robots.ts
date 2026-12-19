import type { MetadataRoute } from "next";
import { getContent } from "@/lib/content";
import { isMaintenanceActive } from "@/lib/maintenance";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

/**
 * robots.txt — maintenance aware:
 * - When maintenance is enabled and search engines are NOT allowed,
 *   the entire site is disallowed.
 * - Otherwise all public pages are crawlable and the sitemap is linked.
 */
export default function robots(): MetadataRoute.Robots {
  const content = getContent();
  const maintenance = content?.maintenance;

  if (content && isMaintenanceActive(maintenance) && maintenance?.allowSearchEngines !== true) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  if (!content) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/"],
      },
    ],
    sitemap: absoluteUrl(content, "/sitemap.xml"),
  };
}
