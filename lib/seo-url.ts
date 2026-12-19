/**
 * URL joining helper — keeps absolute URLs for external/CDN assets and
 * joins relative paths onto the site base URL.
 */
export function absoluteUrlFor(base: string, pathOrUrl: string): string {
  const url = pathOrUrl ?? "";
  if (/^https?:\/\//i.test(url) || url.startsWith("//")) return url;
  const cleanPath = url.startsWith("/") ? url : `/${url}`;
  return `${base}${cleanPath}`;
}
