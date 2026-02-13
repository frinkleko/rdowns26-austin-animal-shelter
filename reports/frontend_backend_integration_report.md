# Frontend & Backend Integration Report

## Objective
Integrate the merged multi-city dataset into the existing app stack without breaking current dashboards, filters, and API shape.

## What Was Changed

### 1) Backend API updates
File updated: `backend/index.js`

#### a) City filter added to SQL query builder
- New query parameter supported: `city`
- Behavior:
  - If `city` is present and not `All`, backend adds `AND City = ?`
  - Works for both endpoints:
    - `GET /api/animals`
    - `GET /api/stats/global`

#### b) Location aggregation made city-aware
- Location query now selects/group by both:
  - `Intake_Found_Location`
  - `City`
- Prevents ambiguous location aggregation across different cities.

#### c) Trend date parsing made robust
- Month extraction now supports both major formats:
  - `MM/DD/YYYY...`
  - `YYYY-MM-DD...`
- Unknown date patterns are excluded from trend results (`HAVING month_year != 'Unknown'`).

#### d) Map point generation adapted to city
- Pseudo-coordinates (hash-based) now use city-specific center points:
  - Austin: `(30.2672, -97.7431)`
  - Long Beach: `(33.7701, -118.1937)`
  - San Jose: `(37.3382, -121.8863)`

### 2) Frontend updates
File updated: `frontend/src/Dashboard.tsx`

#### a) City selector is now functional (not placeholder)
- Previous behavior: non-Austin choices showed alert and reverted.
- New behavior: selection persists and is sent to API as `city` filter.

#### b) Dropdown city options aligned to merged data
- `Austin`
- `Long Beach`
- `San Jose`

#### c) API request params now include city
- Both map stats and gallery/stream queries include current `city`.

#### d) Map center updates by selected city
- React Leaflet map center now follows city selection.
- `key={city}` added so map re-mounts correctly when city changes.

### 3) Data pipeline integration
File updated: `ml_service/process_data.py`

- Replaced single-source intake/outcome merge logic with a multi-source harmonization pipeline.
- Outputs now include:
  - `data/all_records_merged.csv`
  - `backend/shelter.db` (table: `animals`)
  - `ml_service/processed_data.csv`

## Verification Performed

### Data verification
- DB rows: `139,964`
- Distinct cities: `3`
- Source counts and outcome distributions validated directly in SQLite.

### Syntax/build checks run
- `python -m py_compile ml_service/process_data.py` -> passed
- `node --check backend/index.js` -> passed
- `npm run build` in frontend -> failed in this environment because `tsc` is missing (`sh: tsc: command not found`)

## Compatibility Notes
- Existing endpoint URLs and response shapes were preserved.
- Existing frontend filters continue to work.
- Multi-city support is additive and backward-compatible for Austin.

## Known Limitations
- Long Beach dataset has no breed field, so breed-based recommendation quality is lower for those records.
- Some San Jose rows have no `OutcomeDate`; they remain in data but are naturally absent from time-trend buckets.
- Type normalization intentionally collapses non-core species into `Other` to preserve existing UI filter semantics.

## Files Changed
- `ml_service/process_data.py`
- `backend/index.js`
- `frontend/src/Dashboard.tsx`
- `data/animalshelterdata_fy2526_sanjoze.csv` (copied in for reproducible local pipeline)
- `data/all_records_merged.csv` (generated)
- `backend/shelter.db` (regenerated)
- `ml_service/processed_data.csv` (regenerated)
- `reports/data_merge_report.md`
- `reports/frontend_backend_integration_report.md`
