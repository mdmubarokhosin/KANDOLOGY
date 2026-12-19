/**
 * KANDOLOGY content validator CLI.
 *
 * Run before committing:  npm run validate
 * Validates data/kandology.json (Zod) and prints a diagnostic report.
 * Exit code 1 when any ERROR-level issue exists.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateContent, formatIssues } from "../lib/validation";
import { countActiveCategories } from "../lib/categories";

const path = join(process.cwd(), "data", "kandology.json");

let raw: unknown;
try {
  raw = JSON.parse(readFileSync(path, "utf8"));
} catch (err) {
  console.error(`✗ ${path} is not valid JSON:`);
  console.error(`  ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}

const { content, issues } = validateContent(raw);
const errors = issues.filter((i) => i.severity === "error");
const warnings = issues.filter((i) => i.severity === "warning");

console.log(`Validating ${path} ...`);

if (!content) {
  console.error("\n✗ FATAL: the JSON could not be validated into usable content.");
  console.error(formatIssues(issues));
  process.exit(1);
}

if (issues.length === 0) {
  console.log("✓ Structure (Zod), pages, categories, popups and maintenance config are valid.");
} else {
  console.log(`\nFound ${errors.length} error(s) and ${warnings.length} warning(s):`);
  console.log(formatIssues(issues));
}

const brandPages = Object.keys(content.pages);
const faqItems = (content.pages.faq as { items?: unknown[] }).items ?? [];

console.log("\nSummary:");
console.log(`  brand pages:       ${brandPages.length} (${brandPages.join(", ")})`);
console.log(`  policy pages:      ${Object.keys(content.policies).join(", ")}`);
console.log(`  content themes:    ${content.categories.length} total, ${countActiveCategories(content)} active`);
console.log(`  popup notices:     ${content.popupNotices.items.length} (${content.popupNotices.items.filter((p) => p.enabled).length} enabled)`);
console.log(`  homepage sections: ${content.homepage.sections.length} (${content.homepage.sections.filter((s) => s.enabled).length} enabled)`);
console.log(`  faq items:         ${faqItems.length}`);
console.log(`  maintenance:       ${content.maintenance.enabled ? "ENABLED" : "disabled"}`);
console.log(`  languages:         ${content.site.languages.join(", ")}`);

process.exit(errors.length > 0 ? 1 : 0);
