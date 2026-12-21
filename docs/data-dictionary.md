# Data dictionary

> **All values in the supplied workbook are fictional demonstration data** ("SYNTHETIC — for software testing only"). They are not Nigerian energy statistics. The platform keeps each row's `data_status` label and shows a demo-data notice whenever any imported dataset is classified `DEMO`.

Source file: `data/NEIP_developer_test_dataset.xlsx`.

| Worksheet | Rows | Imported as |
|---|---|---|
| `State_Indicators` | 37 (36 states + FCT), reporting year 2025 | `energy_indicators` (dataset type `STATE_INDICATORS`) |
| `Demo_Project_Records` | 60 projects | `energy_projects` (dataset type `ENERGY_PROJECTS`) |
| `Data_Dictionary` | 12 entries | `data_dictionary_entries` (shown on `/about`) |
| `Read_Me` | 9 lines | Stored as the seeded datasets' methodology text |

## State indicators

The workbook's descriptions are reproduced verbatim. The importer strips the `_synthetic` suffix and `illustrative_` prefix from headers, so the canonical column names below also work in CSV uploads.

| Workbook column | Canonical column / DB field | Description (workbook) | Unit / type | Notes (workbook) | Import rule |
|---|---|---|---|---|---|
| `state` | `state` → `states.id` | State or FCT name | Text | Reference geography; includes 36 states and FCT. | Required; must match a state or alias |
| `state_code` | `state_code` | Demo state identifier | Text | Synthetic identifier, not an official government code. | Optional; must agree with the state |
| `latitude` / `longitude` | `latitude`, `longitude` | Approximate state reference point | Decimal degrees | For map-centering and plotting tests; not boundary geometry. | Optional; −90…90 / −180…180 |
| `population_millions_synthetic` | `population_millions` | Illustrative population | Millions | Invented values; do not cite as Nigerian population estimates. | ≥ 0; empty → "No data" (warning) |
| `electricity_access_pct_synthetic` | `electricity_access_pct` | Illustrative electricity access | Percent (0–100) | Synthetic indicator for chart/filter testing. | 0–100 |
| `grid_supply_reliability_pct_synthetic` | `grid_supply_reliability_pct` | Illustrative grid reliability | Percent (0–100) | Synthetic indicator; not measured outage data. | 0–100 |
| `clean_cooking_access_pct_synthetic` | `clean_cooking_access_pct` | Illustrative clean cooking access | Percent (0–100) | Synthetic indicator for dashboard testing. | 0–100 |
| `mini_grid_sites_synthetic` | `mini_grid_sites` | Illustrative mini-grid site count | Count | Invented counts; not an inventory of real projects. | Integer ≥ 0 |
| `solar_public_facility_projects_synthetic` | `solar_public_facility_projects` | Illustrative solar public-facility projects | Count | Invented counts; not verified installations. | Integer ≥ 0 |
| `illustrative_average_tariff_ngn_kwh` | `average_tariff_ngn_kwh` | Illustrative tariff | NGN/kWh | Invented values; not current tariffs. | ≥ 0 |
| `reporting_year` | `reporting_year` | Reference year label | Year | Set to 2025 for consistent prototype filtering. | Required; 1990…next year; unique with state |
| `data_status` | `data_status` | Data provenance warning | Text | Must remain visible in the prototype to avoid presenting demo data as real. | Required; stored verbatim |

## Energy projects

The workbook's dictionary does not describe this sheet. These definitions come from the column names and values.

| Column | DB field | Meaning | Import rule |
|---|---|---|---|
| `project_id` | `project_id` | Business identifier, e.g. `NEIP-DEMO-001` | Required, unique (case-insensitive) |
| `project_name` | `project_name` | Display name | Required, ≤ 200 characters |
| `state` | `state_id` | Host state | Required; must match a state or alias |
| `project_type` | `project_type` | `Solar mini-grid`, `Public facility solar`, `Grid extension`, `Clean cooking pilot` | Required; other values accepted with a warning |
| `status` | `status` | `Planned`, `Under construction`, `Operational`, `Needs verification`, `Decommissioned` | Required; other values accepted with a warning |
| `capacity_kw` | `capacity_kw` | Installed or planned capacity (kW) | ≥ 0 |
| `beneficiaries_estimate` | `beneficiaries_estimate` | Estimated people served | Integer ≥ 0 |
| `latitude`, `longitude` | `latitude`, `longitude`, `location` (PostGIS point) | Project location | Both or neither; PostGIS warns if outside the state (5 km tolerance) or outside Nigeria |
| `commissioning_year` | `commissioning_year` | Year commissioned or planned | 1950–2100 |
| `data_status` | `data_status` | Provenance label | Required; stored verbatim |

## Derived measures

| Measure | Definition |
|---|---|
| National / zonal electricity access | Population-weighted: Σ(population × access %) / Σ population, over states reporting both. The simple mean is shown alongside it. |
| Grid reliability, clean cooking (aggregate) | Population-weighted in the same way |
| Population without access | Σ population × (1 − access % / 100) |
| Mini-grid sites, solar projects (aggregate) | Sum of reported values |
| Average tariff (aggregate) | Population-weighted, like the percentages (the price faced by the average resident) |
| Coverage | Number of states that contributed to an aggregate. Shown as "*n* of 37 states reporting". |
| Access bands | Fixed 20-point classes (0–20, 20–40, 40–60, 60–80, 80–100), used for both the distribution chart and the map |
| State area | `ST_Area` of the boundary on the geography type, in km² |

## Reference geography

| Item | Source |
|---|---|
| 36 states + FCT, six geopolitical zones | `backend/src/data/reference.ts` |
| State boundaries | geoBoundaries gbOpen **NGA ADM1** (simplified), derived from **GRID3 Nigeria State Boundaries (2022)**. Licence **CC BY 4.0**. File: `data/geojson/geoBoundaries-NGA-ADM1_simplified.geojson`. Matched by ISO 3166-2 code (`shapeISO`). |
