# SECURITY_VALIDATION_REPORT.md — KANDOLOGY

**Date:** 2026-12-16 · **Node.js:** v24.23.0 · **npm:** 11.21.3 · **Host runtime:** linux x64 (Hostinger-compatible Node.js hosting)

## 1. Dependency audit — before vs after

| Severity | Before (verified) | After (verified) |
|----------|-------------------|------------------|
| Critical | **1** | **0** |
| High | **3** | **0** |
| Moderate | 0 | 0 |
| Low | 0 | 0 |
| **Total** | **4** | **0** |

- `npm audit` after all fixes: **`found 0 vulnerabilities`** (exit code 0)
- `npm audit --json` metadata: `{critical: 0, high: 0, moderate: 0, low: 0, info: 0, total: 0}`
- The "before" figures reproduce the deployment-log report (3 high + 1 critical) exactly.
- `npm ls --all`: exit code **0** — dependency tree consistent (no UNMET / invalid entries).
- Not suppressed, not filtered: every advisory was fixed at the dependency level (details in SECURITY_AUDIT_REPORT.md).

## 2. Static checks

| Check | Command | Result |
|-------|---------|--------|
| Type check | `npx tsc --noEmit` | ✅ clean (after zod v4 migration) |
| Lint | `npm run lint` | ✅ 0 errors, 0 warnings (rules unchanged) |
| Unit/integration tests | `npm test` | ✅ **38 passed, 0 failed** (popup scheduling/targeting, Zod content validation, categories, maintenance windows, bilingual fallbacks, theme mode control) |
| Production build | `npm run build` | ✅ Compiled successfully, **35/35 static routes** |

## 3. Runtime verification (production server, `npm run start`)

| Check | Result |
|-------|--------|
| Page loads | ✅ 200 on `/bn`, `/en`, `/bn/about`, `/bn/story`, `/en/categories`, `/bn/faq`, `/en/contact`, `/bn/privacy`, `/en/terms` |
| Broken routes / navigation | ✅ none (unknown path → branded 404) |
| Console / hydration errors | ✅ **0 errors** on loaded pages |
| **sharp 0.35.6 image optimization** | ✅ `/_next/image` → 200, `image/png`, valid PNG magic, warm responses ~0.0s |
| Security headers | ✅ HSTS + nosniff + SAMEORIGIN + Referrer-Policy + Permissions-Policy present; `X-Powered-By` absent |
| Light/Dark mode | ✅ toggle works, choice persisted in `localStorage` (`theme`) across pages/refresh |
| Bangla & English | ✅ both languages render (`/bn` default, `/en`) |
| JSON configuration loading | ✅ content, popups, maintenance, theme configs all load (zod v4 parsing verified live) |
| Popup notices | ✅ welcome notice shown once, recorded; explore notice (second popup) shown per its own schedule; no unwarranted repeats |
| Maintenance mode | ✅ enabled → HTML 503 with Bengali maintenance page + noindex headers; `/api/health` stays reachable by design; disabled → pages restored to 200 |
| Contact API | ✅ unconfigured → honest 501; **http:// webhook → rejected with 500** (new guard, live-tested) |
| Production server start | ✅ `server.js` / `npm start` both bind `PORT` from the environment (Hostinger-compatible; `engines: node >=20.9.0` satisfied by 24.x) |

## 4. Production compatibility (Hostinger)

- Runtime: Node.js ≥20.9.0 required, tested on 24.23.0 — no new runtime services, no Docker, no VPS-only dependencies introduced.
- Build/start commands unchanged: `npm ci` → `npm run build` → `npm start` (or `node server.js` startup file).
- Static assets, SSR, API routes, image optimization: all verified post-upgrade.
- Deploy with the updated `package-lock.json` (commit included) so the server installs exactly the audited tree.

## 5. Remaining warnings / limitations (honest disclosure)

1. **ESLint 9.39.5 is past its line's EOL (2026-08-06).** Kept because `eslint-config-next@15.5.31` does not support ESLint 10 (`^7||^8||^9` only). Dev-only; no production impact. Next action: combined Next 16 + ESLint 10 + React 19.3 migration in a dedicated maintenance window.
2. **Major updates not taken** (Next 16.5.2, React 19.3.1, TS 7.0.2, Tailwind 4.3.5, motion 15): all current versions are audit-clean; majors are deferred deliberately to preserve the approved application exactly.
3. **Contact rate limiter is in-memory** (per process instance) — adequate for single-instance Hostinger Node.js hosting; honeypot + field validation remain active.
4. **hPanel host-level scan results** may include items outside this repository (OS layer, other account components, stale server-side `node_modules` from previous deploys). Redeploy with the new lockfile and re-scan.
5. **CSP not added** by design: `next-themes` requires an inline blocking script; revisit with a nonce-based approach later.
