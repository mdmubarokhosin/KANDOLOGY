/**
 * Content category helpers (brand information themes — NOT articles).
 */
import type { Content, ContentCategory } from "./types";

/** Categories available to visitors: active only, sorted by display order. */
export function getActiveCategories(content: Content): ContentCategory[] {
  return content.categories
    .filter((c) => c.active !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function countActiveCategories(content: Content): number {
  return getActiveCategories(content).length;
}
