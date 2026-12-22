# Development status — NEIP prototype

Last updated: **21 Dec 2026**. Deadline: 26 Dec 2026, 12:00.

## Verification results (all run locally on 21 Dec 2026)

| Check | Command | Result |
|---|---|---|
| Backend typecheck | `cd backend && npx tsc --noEmit` | ✅ clean |
| Backend lint | `npm run lint` | ✅ 0 problems |
| Backend build | `npx tsc -p tsconfig.build.json` (`npm run build` = `prisma generate` + this) | ✅ |
| Backend tests | `npm test` (real PostGIS `neip_test` database) | ✅ **102 / 102** (5 files: 34 validation, 8 aggregation, 7 parser, 10 insights, 43 API integration) |
| Frontend typecheck | `cd frontend && npx tsc --noEmit` | ✅ clean |
| Frontend lint | `npm run lint` (`eslint .`) | ✅ 0 problems |
| Frontend unit/component tests | `npm test` | ✅ **16 / 16** |
| Frontend production build | `npm run build` | ✅ 14 routes compiled; smoke-tested with `next start`: pages 200, `/admin` → 307 to login, API proxy 200 |
| End-to-end | `E2E_ADMIN_PASSWORD=… npm run test:e2e` | ✅ **27 / 27** (desktop: 12 public incl. insights, server-rendered HTML, analytics table/sort + 3 admin incl. real XLSX workbook; Pixel 7: 9 page-overflow checks, mobile menu, mobile map, admin pages overflow) |
| Visual review | Playwright screenshots at 1440 px and 390 px of every public and admin page | ✅ no horizontal overflow, no console errors |

Environment used: Windows 11, Node 26.8, PostgreSQL 17.6 with PostGIS 3.7.0, Chromium (Playwright). Other browsers have not been tested.

## Final audit checklist

Legend:
- ✅ **Completed & tested:** automated test or verified by running it.
- ☑️ **Completed:** implemented and manually checked, with no dedicated automated test.
- ⚙️ **Needs configuration:** works, but requires your accounts or secrets.
- ❌ **Not completed**

### Data and provenance
- ✅ Workbook imported through the same validation and import pipeline as admin uploads (37 indicator rows, 60 projects, 0 errors).
- ✅ "DEMO DATA — NOT OFFICIAL STATISTICS" banner and the required wording on every public page; demo labels never stripped (`data_status` stored verbatim).
- ✅ Provenance, reporting year and import timestamps shown: provenance panel, dataset status in the header, and on state and project pages.
- ✅ `VERIFIED` uploads containing synthetic-labelled rows are rejected (`PROVENANCE_CONFLICT`).
- ✅ Real state boundaries from geoBoundaries / GRID3 (CC BY 4.0), documented; all 37 loaded into PostGIS.

### Database
- ✅ PostgreSQL + PostGIS, SRID 4326: MultiPolygon boundaries and project Points, GiST indexes, CHECK constraints, migrations, idempotent seed.
- ✅ Entities: regions, states, energy indicators (multi-year; a historical import is covered by tests), projects, datasets, dataset files, validation issues, import logs, administrators, revoked tokens, data dictionary.
- ✅ PostGIS used for state area, bounding box, containment filter, simplified map shapes, and import-time location checks.

### Public dashboard
- ✅ KPIs with population-weighted access Σ(pop × pct) / Σ pop, coverage counts and simple means.
- ✅ Choropleth map: 37 states, three metrics, legend, tooltips, selection highlight and detail panel, explicit "No data", usable on mobile.
- ✅ Six Recharts charts with year, state, zone and sort filters, plus a table view for each.
- ✅ State Intelligence: search, zone filter, sort, compare up to 6 (shareable URL), state profile.
- ✅ Project explorer: search, filters for state, type, status and year, pagination, map, detail with PostGIS check.
- ☑️ About and methodology page with the data dictionary.
- ✅ **Insights and recommendations** (`/insights`, `GET /api/v1/insights`), added 22 Dec. Rule-based key findings with recommendations; priority score and tier per state with breakdown; intervention segments (action map); per-state actions citing the triggering numbers; need versus project pipeline. Overview "Key insights" panel and state-profile "Recommended actions". Tests: 10 unit + 2 integration + 3 e2e.

### Admin
- ✅ JWT httpOnly-cookie login and logout (with token revocation), Administrator and Analyst roles, no public registration. Initial admin created by the seed; more via the `admin:create` CLI.
- ✅ XLSX/CSV upload: file name and size display, metadata, preview, worksheet selection and re-validation.
- ✅ Validation of columns, types, required fields, percentage ranges, coordinates, duplicates (in file and in database) and spatial warnings, reported by row, column and reason, with a CSV download.
- ✅ Transactional import: all-or-nothing or valid-rows-only, skip/overwrite for duplicates.
- ✅ Dataset management: search, filter, delete with confirmation (cascades records, keeps audit history).
- ✅ Import and audit logs.
- ☑️ Admin dashboard (totals, by-status, recent activity).

### API and security
- ✅ REST API under `/api/v1`: pagination, Zod validation, centralised error format.
- ✅ bcrypt (cost 12), JWT (HS256, issuer and jti), file type checked by content, size limit (413), rate limiting, helmet, CORS allow-list, Origin check on mutating requests (CSRF).
- ✅ Secrets only via environment variables; `.env.example` files contain placeholders only; `.env` is git-ignored.
- ☑️ Next.js security headers (nosniff, DENY framing, referrer policy, permissions policy).
- ❌ Content-Security-Policy for the Next.js pages. The API responses have helmet's CSP; the frontend has none yet.

### Documentation and deployment
- ☑️ README, plus `docs/` architecture, database schema, API, deployment, data dictionary and user guide.
- ☑️ Railway (API) and Vercel (frontend) settings documented in `docs/deployment.md`. The Railway service `neip-api` was created by the user; its domain is `neip-api-production.up.railway.app`.
- ✅ **Database on Neon** (project `wild-rain-59500618`, branch `production`, PostgreSQL 17.12 + PostGIS 3.5.7): migrated and seeded on 21 Dec. Production builds of the API and frontend were run against it with local Postgres stopped: `/health` reports PostGIS 3.5.7, and e2e passed 21/21, including the admin upload → import → delete.
- ✅ **API live on Railway:** https://neip-api-production.up.railway.app. Verified 21 Dec: `/health` → connected, PostGIS 3.5.7 (Neon); overview KPIs and 37 map boundaries; PostGIS area and point-in-state checks; admin login → `/auth/me` (ADMIN) → logout → token rejected (401); admin without login 401; cross-site POST 403; helmet CSP and HSTS headers present.
- ⚙️ **Frontend on Vercel: not deployed yet.** Set `BACKEND_URL=https://neip-api-production.up.railway.app`, then add the Vercel URL to Railway's `CORS_ORIGINS`.
- Production URLs: API https://neip-api-production.up.railway.app · Frontend: to be recorded after the Vercel deploy.

### Known limitations and suggested next steps
1. Rate limits are kept in memory, per API instance. Use a shared store if the API is scaled horizontally.
2. Neon Free-plan compute suspends when idle, so the first request after a pause is slower.
3. Only Chromium is covered by e2e tests. There is no automated axe accessibility scan; manual checks were made (keyboard focus, labels, table views, colour-vision-safe palette).
4. The point-map basemap uses public OpenStreetMap tiles, which are fine for a prototype. Production traffic should use a tile provider covered by an agreement.
5. The workbook has one reporting year (2025). Multi-year views (the year selector, state history) work and are tested with an imported second year, but show a single year with the supplied data.

## Configuration you need to supply

| Where | Variable | Notes |
|---|---|---|
| Railway (API) | `CORS_ORIGINS` | Your Vercel URL |
| Railway (API) | `JWT_SECRET`, `NODE_ENV=production`, `TRUST_PROXY=2` | Secret: ≥ 32 random characters |
| Railway (API) | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon pooled and direct URLs (in `<repo>/.env.local` after `neon deploy`) |
| Vercel (frontend) | `BACKEND_URL` | `https://neip-api-production.up.railway.app` |

## Repository hygiene
- `backend/node_modules` (15,597 files) was committed in an earlier commit (`27b1289 setup backend`) even though `.gitignore` excludes it. Untrack it with `git rm -r --cached backend/node_modules` and commit. The files stay in git history (`.git` is about 84 MB) unless the history is rewritten.

## Change log
- **19 Dec:** repository scaffold; local PostgreSQL + PostGIS; Prisma schema and migration; reference data and boundaries; dataset parser and validation; PostGIS services.
- **20 Dec:** import, delete and audit services; public and admin API; auth; seed; backend unit and integration tests. Frontend: layout, dashboard, map, charts, state and project pages, admin area.
- **21 Dec:** basemap fix (choropleth without tiles), mobile overflow fixes, component tests, Playwright e2e suite, lint and production build, documentation, deployment config, this audit.
- **22 Dec:** production readiness audit of the deployed app (see [AUDIT_REPORT.md](AUDIT_REPORT.md)). Fixed: public pages now server-render their data; state search with no match returned 500; XLSX upload transaction timed out against Neon; unknown state/project ids returned 200 instead of 404.
