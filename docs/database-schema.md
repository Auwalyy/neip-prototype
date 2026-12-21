# Database schema

PostgreSQL 17 (15+ supported) with **PostGIS 3** (SRID **4326**, WGS 84). The schema is defined in `backend/prisma/schema.prisma` and created by `backend/prisma/migrations/20261219161030_init/migration.sql`. The migration also creates the `postgis` extension, the GiST indexes and the CHECK constraints listed below. Geometry columns are declared `Unsupported(...)` in Prisma and read and written with parameterised `$queryRaw` (see `src/services/geo.service.ts`).

## Entity relationships

```
regions 1───* states 1───* energy_indicators *───1 datasets 1───1 dataset_files
                  │                                    │  1───* validation_issues
                  └───* energy_projects *──────────────┘  1───* import_logs (dataset_id SET NULL on delete)
administrators 1───* datasets (uploaded_by)    administrators 1───* import_logs (performed_by)
revoked_tokens (jti)    data_dictionary_entries
```

## Tables

### `regions`: geopolitical zones
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| name | text, unique | North Central, North East, North West, South East, South South, South West |
| code | varchar(8), unique | NC, NE, NW, SE, SS, SW |
| created_at, updated_at | timestamp | |

### `states`: 36 states + FCT
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| name | text, unique | e.g. `Lagos`; the FCT is stored as `FCT` (aliases `Abuja`, `Federal Capital Territory` are accepted on import) |
| state_code | varchar(16), unique | The workbook's **synthetic** code (`NG-01`…`NG-37`). Not an official code. |
| iso_code | varchar(8), unique | ISO 3166-2 (`NG-LA`), used to match boundaries |
| latitude, longitude | decimal(9,6) | Reference point; CHECK range |
| region_id | int FK → regions | indexed |
| boundary_geometry | **geometry(MultiPolygon,4326)** | GiST index `states_boundary_geometry_gist` |
| boundary_source | text | Attribution string (geoBoundaries / GRID3, CC BY 4.0) |

### `energy_indicators`: one row per state per reporting year
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| state_id | int FK → states | unique with `reporting_year` |
| reporting_year | int | CHECK 1990–2100, indexed |
| population_millions | decimal(8,3) null | CHECK ≥ 0 |
| electricity_access_pct | decimal(5,2) null | CHECK 0–100 |
| grid_supply_reliability_pct | decimal(5,2) null | CHECK 0–100 |
| clean_cooking_access_pct | decimal(5,2) null | CHECK 0–100 |
| mini_grid_sites | int null | CHECK ≥ 0 |
| solar_public_facility_projects | int null | CHECK ≥ 0 |
| average_tariff_ngn_kwh | decimal(10,2) null | CHECK ≥ 0 |
| data_status | text | Provenance label copied verbatim from the source row |
| dataset_id | int FK → datasets | **ON DELETE CASCADE**, indexed |
| source_row_number | int | Row in the source file (traceability) |

Nulls mean *missing*. They are never coerced to zero, and the UI shows "No data".

### `energy_projects`
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| project_id | varchar(64), unique | Business key from the source, e.g. `NEIP-DEMO-001` |
| project_name | text | |
| state_id | int FK → states | indexed |
| project_type, status | text | indexed; unknown values accepted with a warning |
| capacity_kw | decimal(12,2) null | CHECK ≥ 0 |
| beneficiaries_estimate | int null | CHECK ≥ 0 |
| latitude, longitude | decimal(9,6) null | CHECK ranges |
| location | **geometry(Point,4326)** null | Synced from lat/lng on import; GiST index `energy_projects_location_gist` |
| commissioning_year | int null | CHECK 1950–2100, indexed |
| data_status | text | Provenance label |
| dataset_id | int FK → datasets | ON DELETE CASCADE |
| source_row_number | int | |

### `datasets`: one row per uploaded file
| Column | Type | Notes |
|---|---|---|
| id | serial PK | |
| filename, original_filename | text | The stored name is sanitised; the original is kept for display |
| file_type | varchar(8) | `XLSX` or `CSV` (detected from the bytes, not the extension) |
| file_size_bytes | int | |
| sha256 | varchar(64) | Used to warn about re-uploads of an identical file |
| dataset_type | enum `DatasetType` | `STATE_INDICATORS`, `ENERGY_PROJECTS` |
| sheet_name | text null | Worksheet used (XLSX) |
| description, methodology | text null | |
| reporting_year | int null | |
| source, geographic_level, provenance | text | Required metadata |
| provenance_class | enum `ProvenanceClass` | `DEMO` or `VERIFIED`. DEMO keeps the demo-data warnings on. |
| uploaded_by | int FK → administrators | SET NULL |
| records_count, successful_records, failed_records | int | |
| upload_status | enum `UploadStatus` | `VALIDATED`, `VALIDATION_FAILED`, `IMPORTED`, `PARTIALLY_IMPORTED`, `IMPORT_FAILED` |
| uploaded_at, imported_at | timestamp | |

### `dataset_files`
The original file bytes (`bytea`) and MIME type, 1:1 with `datasets` (cascade). Keeping the bytes allows re-validation with another worksheet or dataset type without a new upload. They are never served by the public API.

### `validation_issues`
`dataset_id` (cascade), `row_number` (null for file-level issues), `column`, `value` (truncated), `message`, `severity` (`ERROR`/`WARNING`), `code` (for example `OUT_OF_RANGE`, `UNKNOWN_STATE`, `DUPLICATE_IN_FILE`; full list in [api-documentation.md](api-documentation.md#validation-issue-codes)). Indexed on `(dataset_id, severity)`.

### `import_logs`: append-only audit trail
`dataset_id` (**SET NULL** on dataset delete, so history survives), `dataset_label` (file name snapshot), `action` (`IMPORT` / `DELETE`), `status` (`SUCCESS`/`PARTIAL`/`FAILED`), `total_records`, `successful_records`, `failed_records`, `skipped_records`, `options` (jsonb: mode, duplicate strategy), `error_details` (jsonb), `performed_by` (FK → administrators, SET NULL), `created_at` (indexed).

### `administrators`
`email` (unique), `name`, `password_hash` (bcrypt, cost 12), `role` (`ADMIN` = full access; `ANALYST` = read-only admin views), `is_active`, `last_login`. There is no self-registration. Accounts are created by the seed or by `npm run admin:create`.

### `revoked_tokens`
`jti` (PK) and `expires_at` (indexed). Written on logout, so a stolen cookie cannot be replayed after sign-out.

### `data_dictionary_entries`
`field` (unique), `description`, `unit_or_type`, `notes`, `sort_order`. Loaded from the workbook's `Data_Dictionary` sheet and served at `/api/v1/meta/data-dictionary`.

## Spatial queries used

| Purpose | SQL (simplified) |
|---|---|
| Load boundary | `UPDATE states SET boundary_geometry = ST_Multi(ST_CollectionExtract(ST_MakeValid(ST_SetSRID(ST_GeomFromGeoJSON($1),4326)),3))` |
| Serve map shapes | `ST_AsGeoJSON(ST_SimplifyPreserveTopology(boundary_geometry, 0.001), 5)` |
| State area | `ST_Area(boundary_geometry::geography) / 1e6` (km²) |
| Project bbox filter | `location && ST_MakeEnvelope($minLng,$minLat,$maxLng,$maxLat,4326)` |
| State bounding box | `ST_AsGeoJSON(ST_Envelope(boundary_geometry))` |
| Projects in a state | `ST_Intersects(p.location, (SELECT boundary_geometry FROM states WHERE id = $1))` |
| Import location check | `ST_DWithin(s.boundary_geometry::geography, point::geography, 5000)`; plus `ST_Intersects` against every state boundary to detect points "outside Nigeria" |

## Migrations and seed

```bash
npm run db:deploy   # prisma migrate deploy (production-safe, no prompts)
npm run db:seed     # idempotent: safe to run on every deploy
npm run db:migrate  # prisma migrate dev (development, creates new migrations)
```

The seed upserts regions and states, loads the 37 boundaries from `data/geojson/`, creates the initial administrator from `ADMIN_EMAIL` / `ADMIN_PASSWORD` if it is missing, loads the data dictionary, and imports both workbook sheets through the same validation and import pipeline as an admin upload (marked `DEMO`). Sheets already imported are skipped.
