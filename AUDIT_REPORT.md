# NEIP — Production Readiness Audit

**Audited:** 22 December 2026
**Deployment:** https://neip-web-prototype.vercel.app (web, Vercel), https://neip-api-production.up.railway.app (API, Railway) and Neon PostgreSQL 17.12 + PostGIS 3.5.7 (database)
**Method:** real-browser checks (Playwright, Chromium) against the live site; raw-HTML checks without JavaScript; live API checks; KPIs recomputed independently from the source workbook; the full automated test suites. The same Neon database is used locally and live, so admin flows were run against the real data store and cleaned up afterwards.

## Status key

| Status | Meaning |
|---|---|
| **PASS** | Verified with the evidence given |
| **FIXED** | A defect was found and repaired in code; verified locally against Neon. It becomes live after the next push (Vercel and Railway deploy on push) |
| **FAIL** | Does not work and is not fixed |
| **NOT VERIFIED** | Not tested, or not testable from here |

## 1. Summary

The reported symptom was "Analytics charts empty; loading states on States and Projects". It came from how pages were rendered:

- Every public page fetched its data only in the browser.
- So the HTML the server sent contained loading placeholders and no data. A live `curl` of `/analytics` contained no state names at all.
- In a full browser the data did load: 11 charts and 240 marks on `/analytics`, 37 rows on `/states`.
- Anything that reads the page without running JavaScript saw empty charts and loading states. That includes reviewers' tools, link previews, crawlers, and slow devices before scripts load.

Pages now render their data on the server. The audit also found three more defects:

- A State Intelligence search with no match returned **HTTP 500**. Reproduced live.
- **Uploading the real XLSX workbook failed** against Neon with a transaction timeout.
- Unknown state and project ids returned **HTTP 200** instead of 404.

All four are fixed and covered by new automated tests. The admin login error ("Request origin not allowed") was a Railway configuration issue. It is now **resolved on live**: the full admin e2e flow passes against the deployed site.

Nothing is hardcoded in the frontend. The design, navigation and page structure are unchanged.

## 2. Defects found and fixed

| # | Defect | Evidence before | Fix | Evidence after |
|---|---|---|---|---|
| D1 | Public pages were client-rendered only. The HTML had loading skeletons and no records, so charts and tables looked empty to anything that does not run JavaScript | Live raw HTML: `/analytics` 0 occurrences of "Lagos" or "Kano"; `/states` and `/projects` show "Loading…" and no rows | Each page now prefetches, on the server, the exact API paths its components request (`frontend/lib/server-api.ts`, cached 60 s) and passes them down via `<ApiSeed>`. `useApi` uses the seeded response for its first render. The reporting year is known on the first render. If the API is unreachable, the page falls back to fetching in the browser | Local raw HTML: `/analytics` has "Lagos" ×8 and "Kano" ×8; `/states` has 37 rows; `/projects` has 15 rows and 105 project-id mentions. In a browser there are no hydration warnings and no console errors. New e2e test *"pages are server-rendered with real records"* passes locally and **fails on the current live build**, which confirms it detects the defect |
| D2 | `GET /api/v1/states?search=<no match>` returned 500. Typing a non-matching name in State Intelligence showed an error | `curl …/states?year=2025&search=zzz` → `500 INTERNAL_ERROR` locally and **on live** | `listStates` returns early when no state matches. An empty id list had meant "all states" further down, and the lookup failed | Same request → `200 {"data":[]}`; assertion added to the backend integration test |
| D3 | Uploading `NEIP_developer_test_dataset.xlsx` failed with "An unexpected error occurred" | Backend log: `Transaction API error: Transaction not found` at `uploadDataset`. Storing the file and its validation issues over a remote connection exceeded Prisma's 5 s interactive-transaction default | Upload transaction given `{ timeout: 60_000, maxWait: 10_000 }`. The import transaction already had one | New e2e test uploads the real workbook through the admin UI, then checks auto-selected worksheet, preview, duplicate guard, worksheet switch and re-validate, and delete. Passes against Neon |
| D4 | `/states/999`, `/states/abc` and `/projects/NOPE` returned HTTP 200, with "not found" shown only in the page | `curl` → 200 | Detail pages call `notFound()` when the API positively answers 404. An outage still renders the page with its retry state | `/states/999`, `/states/abc`, `/projects/NOPE` → 404; `/states/24`, `/projects/NEIP-DEMO-001` → 200 |
| D5 | Admin sign-in showed "Request origin not allowed" | Earlier: POST with `Origin: https://neip-web-prototype.vercel.app` → 403 | External: `CORS_ORIGINS` set on Railway. Code also normalises trailing slashes and quotes in the value | Live login with wrong credentials → **401 INVALID_CREDENTIALS**, so the origin is accepted. Full admin e2e passes **on live**. A cross-site origin is still rejected (403) |

There is also one accessibility improvement, with no visual change. In chart view, each chart's data table is now also rendered visually hidden, so screen readers and non-JS readers get the values.

## 3. Feature results

### Public pages

| Feature | Status | Evidence |
|---|---|---|
| `/` Overview | PASS (live), FIXED (first paint) | Browser at 1440 px: 5 charts, 22 marks, 37 map boundaries, 6 API calls all 200, no console errors |
| `/insights` | PASS (live), FIXED (first paint) | 1 chart, 37 scatter points, 30 table rows; e2e checks that priorities match the API |
| `/states` | PASS (live), FIXED (first paint, D2) | 37 rows; search, zone filter, sort and compare covered by e2e |
| `/states/[id]` | PASS (live), FIXED (D4) | `/states/24` Lagos renders with map, indicators and recommendations |
| `/projects` | PASS (live), FIXED (first paint) | 15 rows per page, 60 map points; filters and detail link covered by e2e |
| `/projects/[id]` | PASS (live), FIXED (D4) | `/projects/NEIP-DEMO-001` renders with location map |
| `/analytics` | PASS (live), FIXED (first paint) | 11 chart surfaces, 240 marks, no "No data" text |
| `/about` | PASS (live), FIXED (first paint) | 12 data-dictionary rows, methodology and provenance |
| `/login` | PASS (live) | Renders; sign-in works (see Admin) |
| Demo-data notice | PASS | "DEMO DATA — NOT OFFICIAL STATISTICS" banner rendered by the shared public layout, so it appears on every public page (e2e asserts it on the overview) |
| Direct navigation to every route | PASS (live) | All public routes 200; `/admin/*` → 307 to `/login?next=…`; unknown path → 404 |

### Dataset completeness (live API)

| Check | Status | Evidence |
|---|---|---|
| 36 states + FCT | PASS | `/states` returns 37; FCT present; 6 zones contain 37 states in total |
| 60 projects | PASS | `/projects?pageSize=100` → `total: 60` |
| Reporting year | PASS | `/meta` → `reportingYears: [2025]`, `latestYear: 2025` |
| Synthetic labels preserved | PASS | All 37 indicator rows `SYNTHETIC — for software testing only`; all 60 projects `SYNTHETIC — fictional demonstration record` |
| Data dictionary | PASS | 12 entries |
| Provenance | PASS | `containsDemoData: true`; both datasets carry source, methodology (the workbook's Read Me), geographic level and `provenanceClass: DEMO` |
| No duplicate records | PASS | Exactly 2 datasets (37 + 60 records) after all test runs; re-uploading the workbook is blocked until the admin picks *Skip* or *Overwrite* for the 37 / 60 existing rows (e2e) |

### Dashboard calculations

Recomputed directly from `NEIP_developer_test_dataset.xlsx` with ExcelJS, independently of the API, and compared with the live `/dashboard/overview?year=2025`:

| KPI | Workbook | Live API | Status |
|---|---|---|---|
| Electricity access (population-weighted) | 56.68 % | 56.68 | PASS |
| Electricity access (simple average) | 57.00 % | 57 | PASS |
| Population | 223.6 M | 223.6 | PASS |
| People without electricity | 96.87 M | 96.87 | PASS |
| Grid reliability (weighted) | 51.27 % | 51.27 | PASS |
| Clean cooking (weighted) | 48.45 % | 48.45 | PASS |
| Mini-grid sites | 817 | 817 | PASS |
| Solar public-facility projects | 2,243 | 2,243 | PASS |
| Average tariff (weighted) | ₦85.14/kWh | 85.14 | PASS |
| Project capacity / beneficiaries | 24,160 kW / 341,730 | 24,160 / 341,730 | PASS |
| Coverage | 37 / 37, no missing states | 37 / 37, `missingStates: []` | PASS |

### Map

| Check | Status | Evidence |
|---|---|---|
| 37 state boundaries from PostGIS | PASS (live) | `/map/states` 37 features, 0 null geometries; 37 paths drawn |
| Metric switching and legend | PASS | e2e: switch to *Grid supply reliability*, legend updates |
| State selection (dropdown and click) | PASS | e2e: both open the state details panel |
| Missing values | PASS | Grey fill and "No data" label (unit test). Every state has data in this dataset, so it does not show on live |
| PostGIS spatial queries | PASS (live) | Earlier live checks: Lagos area 3,764 km², point-in-state check; `/health` reports PostGIS 3.5.7 |

### Analytics

| Check | Status | Evidence |
|---|---|---|
| All six charts render with data | PASS (live) | e2e checks each heading; 240 marks in the browser |
| Filters (zone, states) | PASS | e2e: selecting Kano + Lagos shows "Showing 2 selected states" |
| Chart / Table toggle | PASS | New e2e: table has 37 rows, back to chart shows the chart |
| Sorting | PASS | New e2e: *value ascending* changes the order; *name* puts Abia first |

### Admin

| Check | Status | Evidence |
|---|---|---|
| Login, session, sign-out | PASS (live) | e2e on live: sign in → dashboard → sign out → `/admin` redirects to login |
| Route protection | PASS (live) | Unauthenticated `/admin` → 307; admin API without cookie → 401 |
| CSV upload, validation report, preview | PASS (live) | e2e: out-of-range value reported at row 3, with column and message |
| XLSX upload, worksheet detection and switching | FIXED (D3) | New e2e with the real workbook against Neon |
| Transactional import (all-or-nothing / valid rows only) | PASS (live) | e2e: all-or-nothing blocked when errors exist; valid-rows import creates 2 records |
| Duplicate handling | PASS | e2e: 37 / 60 existing rows detected; import disabled until a strategy is chosen |
| Dataset management and delete | PASS (live) | e2e: delete dialog states the record count; reporting year disappears from `/meta` |
| Import / audit logs | PASS (live) | e2e: the uploaded file appears in Import logs |

### Responsiveness (live)

| Width | Status | Evidence |
|---|---|---|
| Desktop 1440 px | PASS | No horizontal overflow on any page |
| Tablet 1024 px and 768 px | PASS | No overflow, six nav links visible, none wrapped, no console errors |
| Mobile (Pixel 7, 412 px) | PASS | e2e: no overflow on 9 public pages and the admin pages; mobile menu and map usable |

### Deployment

| Check | Status | Evidence |
|---|---|---|
| Frontend build | PASS | `next build`: 14 routes; static pages regenerate every 60 s |
| Backend build | PASS | `tsc -p tsconfig.build.json` |
| Health | PASS (live) | `/health` 200 via Vercel; DB connected, PostGIS 3.5.7 |
| Environment variables | PASS | Vercel: `BACKEND_URL`. Railway: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `JWT_SECRET`, `NODE_ENV`, `TRUST_PROXY`, `CORS_ORIGINS`. No secrets in the repository (`.env*` git-ignored; examples have placeholders only) |
| CORS / origin check | PASS (live) | Own origin accepted; `Origin: https://evil.example` → 403 |
| Security headers | PASS (live) | API: CSP, HSTS, `nosniff`, `X-Frame-Options`, `Referrer-Policy` |
| Console errors | PASS (live) | None on any page. Only aborted OpenStreetMap tile requests during navigation, which is normal |

## 4. Tests

| Suite | Result |
|---|---|
| Backend type check and lint | clean |
| Backend tests (unit + integration, real PostGIS) | **102 / 102** |
| Frontend type check and lint | clean |
| Frontend unit / component tests | **16 / 16** |
| End-to-end, local stack against Neon (desktop + Pixel 7) | **27 / 27** |
| End-to-end against the live site, before these fixes are deployed | 24 / 25 run (the new XLSX and table-sort tests were added afterwards). The only failure is the new server-rendering test, which is expected until deployment |

## 5. Not verified / remaining

| Item | Status | Note |
|---|---|---|
| Fixes D1–D4 on the live site | NOT VERIFIED | Need a push to `main` (Vercel and Railway deploy automatically). Then re-run: `E2E_BASE_URL=https://neip-web-prototype.vercel.app npm run test:e2e` |
| D3 on Railway specifically | NOT VERIFIED | Reproduced from this machine to Neon. Railway (US East) is closer to Neon (us-east-2), so it may not have shown there, but the fix applies either way |
| Content-Security-Policy for the Next.js pages | FAIL (known gap) | The API sends a CSP; the web pages do not. Other security headers are set |
| Browsers other than Chromium; real phones and tablets | NOT VERIFIED | Device widths were emulated |
| Screen-reader walkthrough, automated axe scan | NOT VERIFIED | Labels, keyboard focus, table views and colour-safe palette were checked by hand and in tests |
