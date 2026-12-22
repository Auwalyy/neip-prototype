# Architecture

## Overview

NEIP is a monorepo with two deployable applications and a shared `data/` folder.

```
                      ┌──────────────────────── Vercel ────────────────────────┐
 Browser  ──HTTPS──►  │ Next.js 15 (App Router)                                 │
                      │  • public pages, admin pages (client components)        │
                      │  • middleware.ts: /admin/* without cookie → /login      │
                      │  • rewrites /api/v1/* and /health → BACKEND_URL         │
                      └───────────────────────────┬─────────────────────────────┘
                                                  │ HTTPS (server-to-server)
                      ┌──────────────────────── Railway ────────────────────────┐
                      │ Express 5 API (/api/v1)                                 │
                      │  helmet · CORS · rate limits · origin check · Zod       │
                      │  routes → controllers → services → Prisma / $queryRaw   │
                      └───────────────────────────┬─────────────────────────────┘
                                                  │
                      ┌───────────────── PostgreSQL 17 + PostGIS 3 (Neon) ──────┐
                      │ states.boundary_geometry  geometry(MultiPolygon,4326)   │
                      │ energy_projects.location  geometry(Point,4326)  (GiST)  │
                      └─────────────────────────────────────────────────────────┘
```

### Why a same-origin proxy

The admin session is an **httpOnly, SameSite=Lax** cookie (`neip_session`) that holds a signed JWT. If the browser called the Railway API directly, the cookie would be third-party, and modern browsers block or partition those. Next.js rewrites keep every browser request on the frontend origin. So:

- no CORS preflights in normal use;
- the cookie is first-party and invisible to JavaScript (XSS cannot read it);
- `SameSite=Lax` plus an **Origin check** on every mutating request (`POST`/`DELETE`) blocks CSRF.

## Backend (`backend/`)

| Layer | Location | Responsibility |
|---|---|---|
| Config | `src/config/env.ts` | Zod-validated environment. The process refuses to start on invalid config (for example a JWT secret shorter than 32 characters). |
| App | `src/app.ts` | `createApp()`: helmet, CORS allow-list, 100 kB JSON limit, cookie parser, `/health` (reports the PostGIS version), `/api/v1` router, 404 and error handlers. |
| Middleware | `src/middleware/` | `requireAuth` (cookie JWT, revocation and active-account check), `requireRole`, `validate(source, schema)`, rate limiters, `checkOrigin`, and a centralised error handler returning `{ error: { code, message, details } }`. |
| Validators | `src/validators/` | Zod schemas for every query, params and body. |
| Controllers | `src/controllers/` | Thin HTTP adapters that return `{ data, meta? }`. |
| Services | `src/services/` | Business logic, described below. |
| Reference data | `src/data/reference.ts` | 6 geopolitical zones, 37 states (synthetic workbook code, ISO 3166-2 code, aliases such as *Abuja / Federal Capital Territory → FCT*), known project types and statuses. |

### Key services

- **dataset-parser.service.** Detects the real file type from the bytes: an XLSX must start with the ZIP signature, and a CSV must not contain binary. It then parses XLSX with ExcelJS or CSV with PapaParse. Row numbers match the spreadsheet, so error reports point at the right line. There is a hard cap of 50,000 rows.
- **dataset-validation.** Pure functions with no database access, and fully unit-tested.
  - Column mapping accepts the workbook's `_synthetic` / `illustrative_` names.
  - Checks: types, required fields, percentage ranges, coordinates, years, text lengths, state names and codes, duplicates within the file and against the database, and unknown categories.
  - Each finding becomes a `ValidationIssue { row, column, value, message, severity, code }`.
- **geo.service** (PostGIS).
  - Loads boundaries with `ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_GeomFromGeoJSON())))`.
  - Serves simplified boundaries.
  - Computes state area with `ST_Area(geography)`.
  - Filters project points by bounding box or by containment in a state.
  - Flags imported points that fall outside their declared state (5 km tolerance, `ST_DWithin` on geography) or outside Nigeria.
- **dataset.service.** The upload, validate, preview, revalidate, import and delete lifecycle (details below).
- **aggregation.** Pure KPI maths:
  - access, reliability and clean-cooking averages are population-weighted, Σ(pop × pct) / Σ pop, over states that report both values;
  - population without access is Σ pop × (1 − access);
  - counts are sums.

  Simple means are also returned for transparency, along with coverage counts so missing data is explicit.
- **indicator / state / project / meta services.** Read models for the public API. They never expose administrator identities or raw file bytes.
- **auth.service.**
  - Passwords: bcrypt with cost 12. Unknown emails are compared against a dummy hash, so response timing does not reveal which accounts exist.
  - Password strength is enforced.
  - Tokens: HS256 JWT with issuer `neip-api`, a `jti`, and an 8-hour expiry by default.
  - Logout writes the `jti` to `revoked_tokens`.

### Import lifecycle

```
upload (multipart) ──► detect type ─► parse ─► map columns ─► validate rows ─► store file bytes + issues
                                                                    │
                       status = VALIDATED | VALIDATION_FAILED ◄─────┘
revalidate (other worksheet / dataset type) ──► same pipeline on the stored bytes
import { mode, duplicateStrategy } ──► re-validate against the current database
        ├─ all_or_nothing: any ERROR → 422, nothing written
        ├─ valid_rows_only: rows with errors are skipped
        ├─ existing rows → 409 unless duplicateStrategy = skip | overwrite
        └─ single Prisma transaction: write rows, sync PostGIS points, update dataset counts
           → status IMPORTED | PARTIALLY_IMPORTED | IMPORT_FAILED, ImportLog written (always)
delete ──► transaction: cascade the dataset's records, keep ImportLogs (dataset_id → NULL), add a DELETE log
```

## Frontend (`frontend/`)

- **Routing.** The `app/(public)/…` route group holds the public pages, which share a header, the demo-data banner and a footer. `app/login` and `app/admin/…` have their own shell.
- **Data access.**
  - `lib/api.ts` (`apiFetch`, typed errors) plus `hooks/useApi` provide loading, error, empty and retry states on every view.
  - `DataContext` holds the dataset metadata and the selected reporting year (persisted in `localStorage`).
  - **Server-rendered first paint.** Each public page is an async server component that prefetches the exact API paths its client components will request (`lib/server-api.ts`, cached for 60 s) and passes the responses down through `<ApiSeed>`. `useApi` uses a seeded response for its first render and skips that first browser request, so the HTML already contains the figures, tables and rankings. If the API is unreachable on the server, nothing is seeded and the page falls back to fetching in the browser. State and project detail pages return HTTP 404 when the API reports the id does not exist.
  - `AuthContext` loads `/auth/me`, handles expiry and sign-out.
- **Maps** (`components/maps`). React Leaflet, loaded client-only with `next/dynamic` and `ssr: false`.
  - The choropleth draws the 37 PostGIS boundaries with no basemap, on fixed 20-point classes from a validated single-hue sequential palette. States with no data get a neutral grey fill and are labelled "No data".
  - Point maps use OpenStreetMap tiles at reduced opacity, with markers coloured by status and a legend.
- **Charts** (`components/charts`). Recharts inside a `ChartFrame` that provides a Chart/Table toggle and the loading, error and empty states. In chart view the table is also rendered visually hidden, so screen readers and non-JavaScript readers get the values.
  - Categorical series use a palette checked for colour-vision deficiency (navy, amber, green) in a fixed order.
  - Tooltips and table views make sure values never rely on colour alone.
- **Forms.** React Hook Form with Zod (`lib/validation.ts`) for login and upload.
- **Security headers** (`next.config.ts`): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `X-Powered-By` disabled. The API adds helmet's headers, including a CSP, to its own responses. A CSP for the Next.js pages is not configured yet (see DEVELOPMENT_STATUS.md).

## Testing strategy

| Level | Tooling | Scope |
|---|---|---|
| Backend unit | Vitest | Validation rules, aggregation maths, parsers |
| Backend integration | Vitest + Supertest against a real PostGIS `neip_test` database | Auth, roles, origin check, the full upload → import → delete cycle, duplicates, error reports, public endpoint correctness, map GeoJSON, PostGIS checks |
| Frontend component | Vitest + Testing Library + jsdom | Formatting and classing, legend, controls, chart frame states, header/nav, demo banner, form validation |
| End-to-end | Playwright (desktop + Pixel 7) | Navigation, map metric switch and selection, filters, comparison, analytics, admin login and upload → import → delete, mobile overflow |
