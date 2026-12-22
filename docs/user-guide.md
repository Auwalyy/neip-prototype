# User guide

## For everyone: the public dashboard

> Every public page shows **DEMO DATA — NOT OFFICIAL STATISTICS**. The current figures are fictional test data. Do not quote them as Nigerian energy statistics.

### The header
- **Navigation:** Overview, State Intelligence, Energy Projects, Analytics, About & Methodology. On phones, use the ☰ menu.
- **Reporting year:** applies to every page and is remembered in your browser. Only years that exist in the database are listed.
- **Dataset status:** when data was last imported, and whether it is demo or verified.

### Overview (`/`)
1. **Headline indicators.** Electricity access, grid reliability and clean cooking are *population-weighted* averages, so large states count more. The card notes give the simple mean and how many states reported ("*n* of 37").
2. **Geopolitical zone:** recalculates every number for that zone.
3. **Map**
   - Choose *Electricity access*, *Grid supply reliability* or *Clean cooking access*. Darker green means a higher value.
   - Grey states have **no data** for that metric. They are not zero.
   - Hover over a state, or tap it on a phone, for its value. Click a state, or pick it from *Select a state*, to open the detail panel, then follow *Full state profile* for more.
4. **Charts and rankings**
   - Access distribution in 20-point bands, highest and lowest states, zones compared, recent projects.
   - Each chart has a **Table** toggle for exact values. It is also accessible to screen readers.
5. **Data provenance:** where each dataset came from, how it was produced, when it was imported, and its demo or verified status.

### Insights (`/insights`)
This page answers "where should we act first, and what should we do there?"
- **Key findings:** generated statements such as "5 states hold 28.7% of people without electricity", sorted from *Act now* to *Note*. Each card shows the evidence, a **What to do** recommendation, and a link to the supporting view.
- **Where to act first:** every state ranked by a priority score from 0 to 100. Select **Why?** to see the score broken into its five parts (people without access, access, reliability, clean cooking and infrastructure gaps) and the recommended actions, each with the numbers that triggered it.
- **Action map:** states plotted by access and reliability, split at the national averages into four intervention types:
  - **Off-grid first:** low access and an unreliable grid.
  - **Extend grid:** low access but a reliable grid.
  - **Fix reliability:** well connected, but unreliable supply.
  - **Sustain:** at or above average on both.

  Bubble size shows people without access. **Table** lists each segment and its states.
- **Need versus pipeline:** high-priority states with their installed mini-grid and solar coverage and their projects by status. Red flags mark *No active projects* or *Thin coverage*.
- **Zone filter:** limits the page to one zone. Ranks stay national.

The Overview page shows the three most urgent findings, and every state profile has a **Recommended actions** panel. These are rule-based screening results for deciding where to look first, not feasibility studies. With demonstration data they are illustrative only.

### State Intelligence (`/states`)
- Search by name, filter by zone, and sort by any indicator column. Missing values sort last and show as "No data".
- Tick **Compare** on up to six states to see them side by side against the national benchmark. The address bar updates, so you can share the comparison link.
- A state's **profile** shows its boundary map, area, national ranks, indicators by year, the projects located there, and provenance.

### Energy Projects (`/projects`)
- Search by project id or name. Filter by state, type, status or commissioning year, and sort the table.
- The map shows projects coloured by status; the legend explains the colours.
- A project page shows its details, location map, provenance, and a **PostGIS check** of whether its coordinates fall inside the recorded state.

### Analytics (`/analytics`)
- Six charts: access by state, regional comparison, grid reliability, clean cooking, population against access, and infrastructure (mini-grids and solar projects).
- Filters at the top: year, zone, chosen states (up to six), and sort order. Use **Table** on any chart for the numbers.

### About & Methodology (`/about`)
Definitions, the data dictionary, calculation methods, boundary source and licences.

## For data administrators

### Signing in
Go to `/login`. Accounts are created by the system operator; there is no sign-up. Sessions last 8 hours from sign-in; after that you are asked to sign in again. Use **Sign out** (sidebar, or the ☰ menu on phones) when you are done.

| Role | Can |
|---|---|
| **Administrator** | Everything below |
| **Analyst** | View the admin dashboard, datasets, validation reports and logs (read-only) |

### Uploading a dataset
1. **Admin → Upload dataset.**
2. Choose the **dataset type**: *State indicators* or *Energy projects*. Use the **CSV template** button for the exact column headers.
3. Drop or choose a file: **.xlsx** or **.csv**, up to 10 MB. The file name and size are shown so you can confirm the right file.
4. Fill in the metadata:
   - **Source** and **provenance statement** (required).
   - Reporting year, description, methodology, geographic level.
   - **Provenance class:** choose **Demo** for test or illustrative data, and **Verified** only for data you can attest to. Rows labelled "synthetic" or "demo" cannot be uploaded as Verified.
5. **Upload and validate.** Nothing is published yet.

### Reviewing validation
The dataset page shows:
- **Worksheet:** for workbooks, switch the sheet or dataset type and re-validate without uploading again.
- **Column check:** which expected columns were found, which are missing, and which are ignored.
- **Preview:** the first 20 rows as parsed.
- **Validation report:** every problem, with its **row number** (matching the spreadsheet), **column**, the **value** found, and the **reason**.
  - **Errors** block a row.
  - **Warnings** are imported but worth checking: for example a missing optional value, a project point outside its state, or a record that already exists.
  - **CSV report** downloads the full list so you can fix the source file.

### Importing
- **All rows or nothing** (recommended) is available only when there are no errors.
- **Valid rows only** imports the good rows and skips rows with errors.
- If some rows match **existing records** (the same state and year, or the same project id), choose **Skip** to keep the existing records or **Overwrite** to replace them with this file.
- Confirm with **Import now**. The import is one transaction: either everything in the plan succeeds, or nothing changes. The result shows how many records were created, overwritten, skipped and failed. Public pages update straight away.

### Managing datasets
- **Datasets:** search by file name, source or description, and filter by status or type.
- **Delete dataset** removes the dataset **and every record it imported**, after you confirm. The import log keeps a permanent record of the deletion.
- **Import logs:** an append-only history of every import attempt (including blocked and failed ones) and every deletion, with who did it and when.

### Troubleshooting uploads
| Message | Fix |
|---|---|
| "Required column … is missing" | Rename the header to match the template. Extra columns are ignored. |
| "must be between 0 and 100" | Percentages must be 0–100, not fractions such as 0.45 or values above 100 |
| "Unknown state" | Use the state name; *FCT*, *Abuja* and *Federal Capital Territory* are all accepted |
| "appears more than once in this file" | Remove the duplicate state + year (or project id) row |
| "rows match records that already exist" | Choose Skip or Overwrite in the import panel |
| "The file exceeds the 10 MB upload limit" | Split the file, or ask the operator to raise `MAX_UPLOAD_MB` |
| "not a valid Excel workbook" | Re-save the file as .xlsx (not .xls), or export it as CSV |
