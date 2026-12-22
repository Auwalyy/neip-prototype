# API documentation

Base path: **`/api/v1`**. Locally the API is at `http://localhost:4000/api/v1`. Through the frontend it is the same path on the frontend origin, proxied by Next.js.

## Conventions

- **Success:** `{ "data": …, "meta"?: { … } }`. Lists that page return `meta: { page, pageSize, total, totalPages }`.
- **Error:** `{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid request query", "details": [{ "field": "yearFrom", "message": "yearFrom must not be after yearTo" }] } }`.
- **Validation:** every query, path parameter and body is checked with Zod. Unknown enum values, out-of-range years and malformed ids return **400**.
- **Pagination:** `page` (≥ 1, default 1) and `pageSize` (1–100, default 20) where listed.
- **Years:** `year` is optional everywhere. If omitted, the latest reporting year in the database is used, and the response echoes the year it used.
- **Missing values** are `null`, never `0`. Aggregates report `coverage`, the number of states that contributed.
- **Provenance:** every indicator and project carries `dataStatus` (the source label) and `provenanceClass` (`DEMO` | `VERIFIED`), or exposes them through its dataset.
- **Rate limits:** 300 requests per minute per IP on `/api/v1`, 10 login attempts per 15 minutes, 30 uploads per 15 minutes. Over the limit returns **429**.

| Status | `error.code` examples | When |
|---|---|---|
| 400 | `VALIDATION_ERROR`, `BAD_REQUEST` | Invalid parameters; unreadable, unsupported or malformed file |
| 401 | `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `TOKEN_EXPIRED`, `TOKEN_REVOKED`, `INVALID_TOKEN` | Missing, expired or revoked session; bad login |
| 403 | `FORBIDDEN` | Role not allowed (Analyst writing), or cross-site `Origin` on a mutating request |
| 404 | `NOT_FOUND`, `ROUTE_NOT_FOUND` | Unknown id or path |
| 409 | `CONFLICT` | Dataset already imported; duplicates need a strategy (`details.code = DUPLICATE_STRATEGY_REQUIRED`) |
| 413 | `FILE_TOO_LARGE` | Upload over `MAX_UPLOAD_MB` (default 10 MB) |
| 422 | `VALIDATION_FAILED`, `NO_VALID_ROWS`, `UNPROCESSABLE_ENTITY` | Import blocked by row errors (all-or-nothing); over 50,000 rows |
| 500 | `IMPORT_FAILED`, `INTERNAL_ERROR` | Transaction rolled back; nothing was changed |

## Health

`GET /health` (outside `/api/v1`)
```json
{ "status": "ok", "database": "connected", "postgis": "3.7.0", "time": "2026-12-21T06:53:35.903Z" }
```

## Public endpoints (no authentication)

### Metadata
| Method & path | Description |
|---|---|
| `GET /meta` | `reportingYears`, `latestYear`, `containsDemoData`, `lastUpdated`, the public view of imported `datasets` (type, source, methodology, provenance, provenanceClass, importedAt, counts) and `boundarySource`. Never includes uploader identities. |
| `GET /meta/data-dictionary` | The workbook's data dictionary: `[{ field, description, unitOrType, notes }]` |
| `GET /regions` | Geopolitical zones with their states |

### Dashboard
`GET /dashboard/overview?year=&regionId=`

Returns `year`, `availableYears`, and `kpis`, where each KPI is `{ value, coverage }`:
- `statesCovered`, `totalStates`;
- `electricityAccessPct` (population-weighted) and `electricityAccessSimpleAvgPct`;
- `populationMillions` and `populationWithoutAccessMillions`;
- `gridSupplyReliabilityPct` (weighted) and its simple mean;
- `cleanCookingAccessPct`;
- `miniGridSites` and `solarPublicFacilityProjects` (sums);
- `averageTariffNgnKwh`.

It also returns:
- `regions[]`: per-zone aggregates;
- `accessDistribution`: 20-point bands plus a `missing` count;
- `electricityAccessRanking` and `gridReliabilityRanking`: `highest` and `lowest` five each;
- a project summary, `recentProjects`, and `provenance`.

**Weighting:** `Σ(population × pct) / Σ population`, over the states that report both values.

### Insights
`GET /insights?year=&regionId=&stateId=`

Turns indicators and project records into decisions. Everything is rule-based and deterministic (`src/services/insights.ts`, unit-tested).

| Field | Content |
|---|---|
| `benchmarks` | National population-weighted access, reliability, clean cooking and tariff; infrastructure per million people without access; total people without access |
| `rankedStates` | Number of states with a priority score (ranks run from 1 to this) |
| `findings[]` | Plain-language findings sorted by severity (`critical` → `warning` → `info`): `headline`, `detail` (with the numbers), `recommendation`, a headline `metric`, and a `link` to the evidence |
| `segments[]` | Intervention types with state counts and people without access: `OFF_GRID_FIRST`, `EXTEND_GRID`, `IMPROVE_RELIABILITY`, `SUSTAIN` (and `INSUFFICIENT_DATA` if any) |
| `states[]` | Per state: `rank`, `score` (0–100), `tier` (`VERY_HIGH`…`LOWER`, by quartile), score `components`, `segment`, `actions[]` (`title`, `rationale` citing the triggering numbers, `severity`), project counts by status, `completeness` |
| `method` | The scoring formula, weights, tier and segment rules, and caveats, as text for display |

- **Scope:** `regionId` limits the output to one zone, and `stateId` to one state (findings are then omitted). Scores, ranks and benchmarks are always computed nationally, so ranks stay comparable.
- **Priority score:** weighted need components: people without access 35%, access gap 25%, reliability gap 15%, clean-cooking gap 10%, infrastructure gap 15%. Missing inputs are dropped and the remaining weights rescaled.
- **Segments:** set by comparing each state's access and reliability with the national averages.
- **Action rules:** intervention type; reliability more than 15 points below the zone average; clean cooking more than 10 points below the national figure, or at least 25 points below the state's own access; bottom-quartile infrastructure with above-median need; a tariff more than 15% above the national figure with below-average reliability; high-priority states with no active projects; project records that need verification.

### States and indicators
| Method & path | Query | Description |
|---|---|---|
| `GET /states` | `search`, `regionId`, `year`, `sort` (`stateName`, `populationMillions`, `electricityAccessPct`, `gridSupplyReliabilityPct`, `cleanCookingAccessPct`, `miniGridSites`, `solarPublicFacilityProjects`, `averageTariffNgnKwh`), `order` (`asc`\|`desc`, default `asc`) | All 37 states with region and that year's indicators (or `null`). Nulls sort last. |
| `GET /states/:id` | `year` | Profile: region, `areaKm2` (PostGIS), boundary GeoJSON, `bbox`, `indicators` with provenance, national `ranks`, project summary for the state, `provenance` |
| `GET /states/:id/indicators` | | All reporting years for the state (historical series) |
| `GET /indicators` | `year`, `regionId`, `stateIds=1,2,3`, `sort`, `order` (default `desc`) | Indicator rows with `meta.national` (weighted national values) |
| `GET /indicators/comparison` | `stateIds` (1–6 ids, required), `year` | Side-by-side states with project counts and the national benchmark |

### Projects
| Method & path | Query | Description |
|---|---|---|
| `GET /projects` | `search` (id/name), `stateId`, `regionId`, `projectType`, `status`, `commissioningYear`, `yearFrom`, `yearTo`, `sort` (`projectId`, `projectName`, `capacityKw`, `beneficiariesEstimate`, `commissioningYear`, `state`), `order`, `page`, `pageSize` | Paginated; `meta` adds `totalCapacityKw`, `totalBeneficiaries` for the whole filtered set |
| `GET /projects/facets` | | Values with counts for `projectTypes`, `statuses`, `commissioningYears`, `states` (for filter controls) |
| `GET /projects/:id` | | By numeric id or business id (`NEIP-DEMO-001`). Includes the dataset's provenance and `spatial: { containingState, matchesRecordedState }` from PostGIS. |

### Map
| Method & path | Query | Response |
|---|---|---|
| `GET /map/states` | | GeoJSON `FeatureCollection` of 37 simplified boundaries; properties `stateId, name, stateCode, isoCode, regionCode, regionName` |
| `GET /map/indicators` | `year` | `[{ stateId, name, regionCode, hasData, …indicators, dataStatus }]` to join to the shapes client-side |
| `GET /map/projects` | `bbox=minLng,minLat,maxLng,maxLat`, `withinStateId`, `projectType`, `status` | GeoJSON `FeatureCollection` of project points (`withinStateId` uses `ST_Intersects` with the state boundary) |

Example:
```
GET /api/v1/projects/NEIP-DEMO-001
{ "data": { "projectId": "NEIP-DEMO-001", "projectName": "Demonstration Energy Project 001",
  "projectType": "Public facility solar", "status": "Under construction", "capacityKw": 62,
  "beneficiariesEstimate": 581, "latitude": 6.2149, "longitude": 7.9387, "commissioningYear": 2019,
  "dataStatus": "SYNTHETIC — fictional demonstration record", "provenanceClass": "DEMO",
  "state": { "id": 11, "name": "Ebonyi", "regionCode": "SE", "regionName": "South East" },
  "dataset": { "id": 2, "source": "…", "provenance": "…", "importedAt": "…" },
  "spatial": { "containingState": "Ebonyi", "matchesRecordedState": true } } }
```

## Authentication

The session is an **httpOnly cookie** `neip_session`:
- contents: an HS256 JWT with issuer `neip-api` and a `jti`;
- attributes: `SameSite=Lax` by default, and `Secure` in production;
- lifetime: `JWT_EXPIRES_IN`, default 8 hours.

There is no bearer-token header and no public registration.

| Method & path | Body | Result |
|---|---|---|
| `POST /auth/login` | `{ "email", "password" }` | 200 `{ admin: { id, name, email, role }, expiresAt }` and sets the cookie. 401 `INVALID_CREDENTIALS` uses the same message for unknown email and wrong password. |
| `POST /auth/logout` | | Revokes the token's `jti` and clears the cookie |
| `GET /auth/me` | | Current administrator and `expiresAt`. 401 if the session is missing, expired or revoked. |

**CSRF protection:** `POST` and `DELETE` requests that carry an `Origin` header must come from the API's own host or an origin in `CORS_ORIGINS`. Otherwise they get **403**.

## Admin endpoints (authenticated)

Roles: **ADMIN** can do everything. **ANALYST** can read admin views but cannot upload, revalidate, import or delete (403).

| Method & path | Role | Description |
|---|---|---|
| `GET /admin/dashboard` | any | Totals, datasets by status, recent uploads and imports, record counts |
| `GET /admin/datasets` | any | `search`, `status`, `datasetType`, `page`, `pageSize` |
| `GET /admin/datasets/template?type=STATE_INDICATORS\|ENERGY_PROJECTS` | any | Blank CSV template with the expected header row |
| `GET /admin/datasets/columns` | any | Column specifications (required, kind, ranges) for both dataset types |
| `POST /admin/datasets/upload` | ADMIN | `multipart/form-data`, described below. Parses and validates, but **does not import**. Returns **201** with the dataset detail. |
| `GET /admin/datasets/:id` | any | Metadata, worksheets, column mapping, 20-row preview, validation summary, import history |
| `GET /admin/datasets/:id/errors` | any | `severity`, `page`, `pageSize` (≤ 500), `format=json\|csv`. CSV is a downloadable error report with columns row, column, value, severity, code and message; cells are escaped against formula injection. |
| `POST /admin/datasets/:id/revalidate` | ADMIN | `{ "sheetName"?, "datasetType"? }`: validate the stored file again with another worksheet or type |
| `POST /admin/datasets/:id/import` | ADMIN | `{ "mode": "all_or_nothing" \| "valid_rows_only", "duplicateStrategy"?: "skip" \| "overwrite" }` |
| `DELETE /admin/datasets/:id` | ADMIN | Deletes the dataset and all records it imported, in one transaction. Returns `{ id, removedIndicators, removedProjects }`. |
| `GET /admin/import-logs` | any | `status`, `datasetId`, `page`, `pageSize` |

### Upload fields (`multipart/form-data`)
| Field | Required | Notes |
|---|---|---|
| `file` | yes | `.xlsx` or `.csv`, ≤ `MAX_UPLOAD_MB`. The type is checked from the file bytes, not the extension. |
| `datasetType` | yes | `STATE_INDICATORS` or `ENERGY_PROJECTS` |
| `sheetName` | no | XLSX worksheet. If omitted, the sheet whose headers best match the type is chosen. |
| `source` | yes | 2–300 characters |
| `provenance` | yes | Provenance statement |
| `provenanceClass` | yes | `DEMO` keeps demo-data notices on; `VERIFIED` only for data you can attest to |
| `reportingYear` | no | 1990–2100 |
| `geographicLevel` | no | Default `State` |
| `description`, `methodology` | no | |

### Import result
```json
{ "data": { "datasetId": 7, "totalRows": 3, "created": 2, "overwritten": 0, "skipped": 0,
            "failed": 1, "warnings": 0, "status": "PARTIALLY_IMPORTED" } }
```
Every import attempt writes an `import_logs` row, including blocked and failed attempts.

### Validation issue codes
| Code | Severity | Meaning |
|---|---|---|
| `EMPTY_FILE` | error | No data rows |
| `MISSING_COLUMN` | error | A required header is absent (reported once, at file level) |
| `UNKNOWN_COLUMN` | warning | Extra column; ignored |
| `REQUIRED` | error | Required cell is empty |
| `INVALID_NUMBER`, `NOT_INTEGER`, `INVALID_YEAR` | error | Wrong type |
| `OUT_OF_RANGE` | error | For example a percentage outside 0–100 |
| `NEGATIVE_VALUE` | error | Counts, capacity, tariff and population must be ≥ 0 |
| `INVALID_COORDINATE` | error | Latitude outside −90…90 or longitude outside −180…180 |
| `INCOMPLETE_COORDINATES` | error | Only one of latitude/longitude given |
| `TEXT_TOO_LONG` | error | Exceeds the column's maximum length |
| `UNKNOWN_STATE` | error | Not one of the 36 states + FCT (common aliases are accepted) |
| `STATE_CODE_MISMATCH` | error | `state_code` contradicts the state name |
| `PROVENANCE_CONFLICT` | error | Upload marked `VERIFIED` but rows are labelled synthetic or demo |
| `DUPLICATE_IN_FILE` | error | Same state+year, or same project id, appears twice in the file |
| `DUPLICATE_IN_DATABASE` | warning | Record already exists; resolved by `duplicateStrategy` at import |
| `DUPLICATE_FILE` | warning | Identical file (SHA-256) uploaded before |
| `MISSING_VALUE` | warning | Optional indicator empty; stored as null ("No data") |
| `YEAR_MISMATCH` | warning | Row year differs from the dataset's declared reporting year |
| `UNKNOWN_CATEGORY` | warning | Unrecognised project type or status (accepted) |
| `OUTSIDE_STATE_BOUNDARY` | warning | Point is more than 5 km outside its declared state (PostGIS) |
| `OUTSIDE_NIGERIA` | warning | Point is outside every state boundary (PostGIS) |

### Example: upload and import with curl

```bash
# Through the frontend proxy (or http://localhost:4000 directly). An Origin header is not needed for curl.
curl -c jar -H 'content-type: application/json' \
  -d '{"email":"admin@example.org","password":"…"}' http://localhost:3000/api/v1/auth/login
curl -b jar -F file=@indicators-2024.csv -F datasetType=STATE_INDICATORS -F source="Ministry export" \
  -F provenance="Internal test file" -F provenanceClass=DEMO -F reportingYear=2024 \
  http://localhost:3000/api/v1/admin/datasets/upload
curl -b jar -H 'content-type: application/json' -d '{"mode":"valid_rows_only"}' \
  http://localhost:3000/api/v1/admin/datasets/7/import
```
