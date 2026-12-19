/**
 * Central content loader.
 *
 * Reads /data/kandology.json at REQUEST TIME with an mtime+size based
 * cache, so the JSON file is the real single source of truth:
 * - Editing the file (locally or via deployment) takes effect on the next
 *   request — no React/TypeScript changes needed.
 * - If the file becomes temporarily unreadable/broken, the last known good
 *   content is still served (never a blank site).
 * - Validation runs on every (re)load; problems are logged server-side.
 */
import fs from "node:fs";
import path from "node:path";
import { validateContent } from "./validation";
import type { ValidationIssue } from "./validation";
import type { Content } from "./types";

export const CONTENT_FILE_PATH = path.join(process.cwd(), "data", "kandology.json");

interface ContentCache {
  mtimeMs: number;
  size: number;
  content: Content | null;
  issues: ValidationIssue[];
}

let cache: ContentCache | null = null;
let loggedFor = -1;

function statFile(): fs.Stats | null {
  try {
    return fs.statSync(CONTENT_FILE_PATH);
  } catch {
    return null;
  }
}

export function readRawContentFile(): { raw: string | null; parseError: string | null } {
  try {
    return { raw: fs.readFileSync(CONTENT_FILE_PATH, "utf8"), parseError: null };
  } catch (err) {
    return { raw: null, parseError: err instanceof Error ? err.message : String(err) };
  }
}

function logIssues(issues: ValidationIssue[], mtimeMs: number) {
  if (loggedFor === mtimeMs || issues.length === 0) return;
  loggedFor = mtimeMs;
  const errors = issues.filter((i) => i.severity === "error");
  const warnings = issues.filter((i) => i.severity === "warning");
  console.warn(
    `[kandology] Content validation found ${errors.length} error(s) and ${warnings.length} warning(s) in data/kandology.json. Run "npm run validate" for the full report.`,
  );
  for (const item of issues.slice(0, 12)) {
    console.warn(`  [${item.severity.toUpperCase()}] ${item.path} — ${item.message}`);
  }
}

/**
 * Load, validate and cache the central content. Returns null only when no
 * good version of the JSON has ever been seen by this process.
 */
export function getContent(): Content | null {
  const stat = statFile();
  if (cache && stat && cache.mtimeMs === stat.mtimeMs && cache.size === stat.size) {
    return cache.content;
  }

  const { raw, parseError } = readRawContentFile();
  if (raw === null) {
    console.error(`[kandology] Cannot read data/kandology.json: ${parseError}`);
    return cache?.content ?? null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error(
      `[kandology] data/kandology.json is not valid JSON (${err instanceof Error ? err.message : String(err)}). Serving the last known good content.`,
    );
    return cache?.content ?? null;
  }

  const { content, issues } = validateContent(parsed);
  const mtimeMs = stat?.mtimeMs ?? 0;
  if (content) {
    cache = { mtimeMs, size: stat?.size ?? 0, content, issues };
    logIssues(issues, mtimeMs);
    return content;
  }

  console.error("[kandology] data/kandology.json could not be validated into usable content. Serving the last known good content.");
  return cache?.content ?? null;
}

/** Loader variant that also returns the current validation issues (CLI/tests). */
export function getContentWithIssues(): { content: Content | null; issues: ValidationIssue[] } {
  const content = getContent();
  if (cache && cache.content === content) return { content, issues: cache.issues };
  const { raw, parseError } = readRawContentFile();
  if (raw === null) {
    return { content: null, issues: [{ path: "data/kandology.json", message: `File cannot be read: ${parseError}`, severity: "error" }] };
  }
  try {
    const { content: parsed, issues } = validateContent(JSON.parse(raw));
    return { content: parsed, issues };
  } catch (err) {
    return {
      content: null,
      issues: [{ path: "$", message: `Invalid JSON: ${err instanceof Error ? err.message : String(err)}`, severity: "error" }],
    };
  }
}
