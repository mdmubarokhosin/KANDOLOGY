# SECURITY_FIX_CHANGELOG.md — KANDOLOGY

**Date:** 2026-12-16 · **Baseline:** commit `16d2f65` (tag `backup/pre-security-audit`, branch `security-checkpoint`)

## 1. Dependency changes

| Package | Before | After | Change type | Reason |
|---------|--------|-------|-------------|--------|
| `next` | `15.5.4` (pinned) | `15.5.31` (pinned) | Patch-level (same 15.5 minor) | 38 published advisories incl. **3 Critical RCEs** (React flight protocol; image-optimizer AVIF; image-optimizer SVG), middleware/proxy bypasses, DoS, SSRF, cache poisoning. 15.5.31 is the latest patched 15.x release — no major-version jump required |
| `eslint-config-next` | `15.5.4` (pinned) | `15.5.31` (pinned) | Patch-level | Kept in lockstep with `next` (shared release line) |
| `sharp` | `^0.34.3` (0.34.5 installed) | `^0.35.6` | 0.x minor bump (npm marks "major" for 0.x) | Inherited libvips CVE-2026-33327/33328/35590/35591, libheif and librsvg advisories via `sharp <=0.35.5-rc.1`. Runtime image optimization re-verified (valid PNG, fast warm responses) |
| `zod` | `^3.25.76` (3.25.76 installed) | `^4.6.7` | **Major (3 → 4)** | GHSA-mrhx-c7xc-m3w5 (memory exhaustion); no patched v3 release exists. Migration effort: 3 small code changes (below) |
| `postcss` | `^8.5.6` (devDep) | `^8.5.6` resolving to **8.5.35** | In-range update | Patched 8.x release (GHSA-r28c-9q8g-f849, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-qx2v-qp2m-jg93) |
| — vendored copy in `next` | postcss ≤8.5.22 (nested) | **deduped to 8.5.35** | npm override | No Next 15.x vendors patched postcss (fixed vendoring appears only in Next 16.5.2). See justification below |

**Deliberately NOT updated** (audit-clean; preservation of the approved stack):

- `react` / `react-dom` `19.1.0` (latest available 19.3.1 — no advisory against 19.1.0; next@15.5.31 peer satisfied)
- `eslint` `9.39.5` (final v9 release; ESLint 10 unsupported by `eslint-config-next@15.5.x` peers `^7||^8||^9`)
- `motion`, `tailwindcss`, `typescript`, `@types/*` (no advisories; major versions = unnecessary churn)

## 2. npm override justification (transparency)

`package.json` now contains:

```json
"overrides": { "postcss": "$postcss" }
```

- `$postcss` is npm's **reference form**: every nested instance (including the copy vendored inside `next`) resolves to the same postcss that the direct devDependency resolves to (8.5.35).
- This is **not** a warning suppressor: `postcss 8.5.35` is the official patch release on the same 8.x line that fixes the four published postcss advisories. No Next 15.x release vendors it; the only alternative was a Next 16 major migration, which conflicts with this audit's preservation mandate.
- Verified end-to-end: `npm audit` → **0 vulnerabilities**, production build + runtime image/CSS rendering all green.

## 3. Source-code changes

| File | Change | Why |
|------|--------|-----|
| `package.json` / `package-lock.json` | Dependency updates + override + regenerated lock | Vulnerability remediation |
| `lib/schema.ts` | 2 × `.default({})` → `.prefault({})` (theme/modeControl objects) | **zod v4 breaking change:** object-level `.default()` now requires a full output value; `.prefault()` routes the raw input through the inner schema — identical behaviour to v3 (nested defaults still applied) |
| `lib/validation.ts` | `zodPath(problem.path)` → path segments filtered to `string \| number` | **zod v4:** `ZodIssue.path` is now `PropertyKey[]` (may contain symbols) |
| `next.config.ts` | Added `Strict-Transport-Security: max-age=31536000; includeSubDomains` | Header hardening (HTTPS site on Hostinger) |
| `app/api/contact/route.ts` | Added HTTPS-only guard for `CONTACT_WEBHOOK_URL` (rejects `http://` with HTTP 500 before fetch) | Prevents plaintext delivery / accidental internal-target SSRF from a misconfigured env value |
| `.env.example` | Documented the HTTPS requirement for the webhook | Consistency with the new guard |

## 4. Breaking changes & compatibility adjustments

- **zod 3 → 4 (only real breaking change):** limited to the two adjustments above. All 38 unit tests (incl. full content-validation coverage), `tsc`, lint and the production build pass unchanged; JSON content loads identically at runtime (popup, maintenance 503 and theme configs all re-verified live).
- **next 15.5.4 → 15.5.31:** no breaking changes (patch-level). Build output identical (35 routes), React 19.1.0 peer requirement satisfied (`^19.0.0`).
- **sharp 0.34 → 0.35:** no API usage in application code (used by next/image internally). Verified: `/_next/image` returns valid optimized PNGs.
- No design, content, route, i18n, SEO or feature changes of any kind.

## 5. Rollback

The pre-audit state is preserved at tag `backup/pre-security-audit` (branch `security-checkpoint`). `git checkout backup/pre-security-audit` restores it.
