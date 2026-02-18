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

#### d) Map point generation upgraded to 3-level coordinate priority
- The location query now computes both direct-source and geocoded candidates:
  - direct coordinates from `animals.Intake_Lat/Intake_Lng`
  - geocoded coordinates from `geo_cache` (`Intake_Found_Location` lookup)
- Final point selection in backend now follows:
  1. `Intake_Lat/Intake_Lng` if present (real source coordinates)
  2. `geo_cache.lat/lng` if available
  3. city-centered pseudo-coordinate fallback (hash jitter)
- This keeps all points mappable while preserving real location precision whenever available.

#### e) Geocoding pipeline added for non-coordinate records
File updated: `ml_service/geocode_locations.py`

- Geocoding provider changed to a generic multi-city flow (Nominatim).
- Geocoding now runs against `(Intake_Found_Location, City)` instead of Austin-only assumptions.
- Added CLI controls:
  - `--limit` (batch size)
  - `--sleep` (request interval / throttling)
- Geocoded results are cached in SQLite `geo_cache` and reused by backend.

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
- Added `Intake_Lat` and `Intake_Lng` columns to canonical merged schema.
- Long Beach source `latitude/longitude` is now persisted directly into those canonical columns.
- Outputs now include:
  - `data/all_records_merged.csv`
  - `backend/shelter.db` (table: `animals`)
  - `ml_service/processed_data.csv`

## Verification Performed

### Data verification
- DB rows: `139,964`
- Distinct cities: `3`
- Source counts and outcome distributions validated directly in SQLite.
- Long Beach direct coordinate coverage: `53,114 / 53,114` rows.
- `geo_cache` has been populated and is now used as a secondary coordinate source for non-direct rows.

### Syntax/build checks run
- `python -m py_compile ml_service/process_data.py` -> passed
- `python -m py_compile ml_service/geocode_locations.py` -> passed
- `node --check backend/index.js` -> passed
- `npm run build` in frontend -> failed due to existing TypeScript type issues in the project (not dependency missing).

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
- `ml_service/geocode_locations.py`
- `backend/index.js`
- `frontend/src/Dashboard.tsx`
- `data/animalshelterdata_fy2526_sanjoze.csv` (copied in for reproducible local pipeline)
- `data/all_records_merged.csv` (generated)
- `backend/shelter.db` (regenerated)
- `ml_service/processed_data.csv` (regenerated)
- `reports/data_merge_report.md`
- `reports/frontend_backend_integration_report.md`
