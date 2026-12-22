# NEIP — Nigeria Energy Intelligence Platform

A data-driven platform for exploring electricity access, grid reliability, clean cooking and energy-infrastructure indicators across Nigeria's 36 states and the FCT. It has a public dashboard and a separate, authenticated data-administration area for uploading, validating and importing datasets.

## Live demo

| | URL |
|---|---|
| Web app | https://neip-web-prototype.vercel.app |
| API (base) | https://neip-api-production.up.railway.app/api/v1 |
| API health | https://neip-api-production.up.railway.app/health |
| Admin area | https://neip-web-prototype.vercel.app/login (reviewer credentials are supplied with the submission) |

Hosting: web on Vercel, API on Railway, PostgreSQL + PostGIS on Neon. The API may take a few seconds to answer the first request after a quiet period.

> DEMO DATA — NOT OFFICIAL STATISTICS.
> The energy indicators and project records in this prototype are fictional demonstration data provided for software testing. They must not be read as actual Nigerian energy statistics. The platform shows this notice on every public page, and keeps the source file's `data_status` labels on every record.

## What is in the box

| Area | Highlights |
|---|---|
| Public dashboard (`/`) | Population-weighted national KPIs; an interactive Leaflet choropleth of 37 state boundaries (access, reliability or clean cooking) with legend, tooltips, selection and a detail panel; distribution, rankings, regional comparison, recent projects and a provenance panel; year and zone filters. |
| Insights (`/insights`) | Generated key findings with "what to do" recommendations; a state priority ranking with transparent score breakdowns; an action map that sorts states into off-grid-first, extend-grid, fix-reliability or sustain; need versus project pipeline. The Overview and every state profile show the relevant recommendations. |
| State Intelligence (`/states`, `/states/:id`) | Search, zone filter, sort, side-by-side comparison of up to 6 states, and state profiles. Profiles show PostGIS boundary area, national ranks and indicator history. |
| Project Explorer (`/projects`) | Search and filters by state, type, status and year; a point map; and project detail with a PostGIS check that the project's point lies inside its state. |
| Analytics (`/analytics`) | Six Recharts charts, each with a chart/table toggle, plus year, state, zone and sort filters. |
| About (`/about`) | Methodology, the data dictionary, sources and licences. |
| Admin (`/admin`) | JWT cookie login with Administrator or Analyst (read-only) roles. XLSX/CSV upload with worksheet selection, preview and row/column/reason validation reports. Transactional imports (all-or-nothing or valid-rows-only, with a skip/overwrite strategy for duplicates). Dataset management and an append-only import/audit log. |

## Architecture in one picture

```
Browser ──► Next.js 15 (Vercel)  ──/api/v1/* rewrite──►  Express 5 API (Railway)  ──►  PostgreSQL 17 + PostGIS
            React 19, Tailwind 4,                          Zod, JWT, Prisma 6,          geometry(MultiPolygon,4326)
            Recharts, React Leaflet                        ExcelJS, PapaParse           geometry(Point,4326), GiST
```

The browser only ever talks to the frontend origin. Next.js proxies `/api/v1/*` to the API, so the httpOnly session cookie is first-party. See [docs/architecture.md](docs/architecture.md).

## Repository layout

```
backend/    Express + Prisma API, migrations, seed, tests (Vitest + Supertest)
frontend/   Next.js App Router app, component tests (Vitest), e2e tests (Playwright)
data/       NEIP_developer_test_dataset.xlsx and geojson/ (state boundaries, CC BY 4.0)
docs/       architecture, database schema, API, deployment, data dictionary, user guide
docs/deployment.md     Railway (API) + Vercel (frontend) settings; database is Neon (neon.ts)
DEVELOPMENT_STATUS.md   Progress log and final audit checklist
```

## Running locally

**Prerequisites:** Node.js 20+ (tested on 22–26), npm, and PostgreSQL 15+ with **PostGIS 3** installed. Docker is not required. The `postgis/postgis` image works if you prefer it.

```bash
# 1. Databases (PostGIS must be installable; the first migration runs CREATE EXTENSION postgis)
createdb neip
createdb neip_test

# 2. Backend
cd backend
cp .env.example .env            # set DATABASE_URL, TEST_DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run db:deploy               # apply migrations (creates the PostGIS extension, tables, GiST indexes, CHECKs)
npm run db:seed                 # regions, 37 states + boundaries, initial admin, data dictionary, workbook import
npm run dev                     # http://localhost:4000  (GET /health)

# 3. Frontend (second terminal)
cd frontend
cp .env.example .env.local      # BACKEND_URL=http://localhost:4000
npm install
npm run dev                     # http://localhost:3000
```

Sign in at `http://localhost:3000/login` with the `ADMIN_EMAIL` / `ADMIN_PASSWORD` you set. There is no public registration. To add or reset accounts:

```bash
cd backend
ADMIN_PASSWORD='S0me-strong-pass' npm run admin:create -- --email analyst@example.org --name "Data Analyst" --role ANALYST
ADMIN_PASSWORD='N3w-strong-pass'  npm run admin:create -- --email admin@example.org --reset
```

## Quality checks

```bash
cd backend  && npm run typecheck && npm run lint && npm test && npm run build
cd frontend && npm run typecheck && npm run lint && npm test && npm run build
# End-to-end (both servers running; uses a real admin account, and creates then deletes a test dataset)
cd frontend && E2E_ADMIN_PASSWORD='…' npm run test:e2e
```

Latest results are recorded in [DEVELOPMENT_STATUS.md](DEVELOPMENT_STATUS.md).

## Documentation

- [Architecture](docs/architecture.md)
- [Database schema](docs/database-schema.md)
- [API documentation](docs/api-documentation.md)
- [Deployment (Vercel + Railway + Neon)](docs/deployment.md)
- [Data dictionary](docs/data-dictionary.md)
- [User guide](docs/user-guide.md)

## Data sources and licences

- **Indicators and projects:** `data/NEIP_developer_test_dataset.xlsx`. Fictional demonstration data supplied for software testing. Not official statistics.
- **State boundaries:** geoBoundaries gbOpen NGA ADM1, simplified (Runfola et al., 2020), derived from *GRID3 Nigeria State Boundaries* (2022). Licensed **CC BY 4.0**. Matched to states by ISO 3166-2 code.
- **Point-map basemap:** © OpenStreetMap contributors (ODbL), loaded at runtime from the OSM tile servers.
