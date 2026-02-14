# Data Merge Report

## Scope
This report documents how three shelter datasets were merged into one canonical table used by the current stack:
- `data/all_records.csv` (Austin, existing baseline)
- `data/animal-shelter-intakes-and-outcomes_longbeach.csv` (Long Beach)
- `data/animalshelterdata_fy2526_sanjoze.csv` (San Jose FY25-26)

Output table:
- `data/all_records_merged.csv`
- Also loaded into SQLite table `backend/shelter.db` -> `animals`

## Final Result Summary
- Total merged rows: **139,964**
- Source breakdown:
  - Austin (`Austin_All_Records`): 76,940
  - Long Beach (`LongBeach_OpenData`): 53,114
  - San Jose (`SanJose_OpenData_FY2526`): 9,910
- City breakdown:
  - Austin: 76,940
  - Long Beach: 53,114
  - San Jose: 9,910

## Canonical Schema Used
To keep frontend/backend compatibility, the merged table keeps the existing app-facing column names:
- `Animal_ID`
- `Intake_Name`
- `Intake_DateTime`
- `Intake_MonthYear`
- `Intake_Found_Location`
- `Intake_Intake_Type`
- `Intake_Intake_Condition`
- `Intake_Animal_Type`
- `Intake_Sex_upon_Intake`
- `Intake_Age_upon_Intake`
- `Intake_Breed`
- `Intake_Color`
- `Outcome_Name`
- `Outcome_DateTime`
- `Outcome_MonthYear`
- `Outcome_Date_of_Birth`
- `Outcome_Outcome_Type`
- `Outcome_Outcome_Subtype`
- `Outcome_Animal_Type`
- `Outcome_Sex_upon_Outcome`
- `Outcome_Age_upon_Outcome`
- `Outcome_Breed`
- `Outcome_Color`
- `Target_Outcome`

Added metadata columns:
- `Intake_Lat`
- `Intake_Lng`
- `Data_Source`
- `City`
- `Source_Record_ID`
- `Raw_Intake_Type`
- `Raw_Intake_Condition`
- `Raw_Outcome_Type`

## Feature Mapping and Tradeoff Decisions

### 1) Equivalent fields merged directly
- IDs: `Animal ID` / `AnimalID` -> `Animal_ID`
- Names: `Name_intake` / `Animal Name` / `AnimalName` -> `Intake_Name`
- Outcome category: `Outcome_Type` / `Outcome Type` / `OutcomeType` -> `Outcome_Outcome_Type`
- Intake condition: `IntakeCondition` / `Intake Condition` / `IntakeCondition` -> `Intake_Intake_Condition`
- Intake type: `Intake_Type` / `Intake Type` / `IntakeType` -> `Intake_Intake_Type`

### 2) Semantically similar but format-different fields normalized
- Animal type normalized to app categories:
  - `DOG` -> `Dog`
  - `CAT` -> `Cat`
  - `BIRD` -> `Bird`
  - non-core types (`RABBIT`, `REPTILE`, `WILD`, etc.) -> `Other`
- Sex normalized to shelter-style labels:
  - `MALE` -> `Intact Male`
  - `FEMALE` -> `Intact Female`
  - `NEUTERED` -> `Neutered Male`
  - `SPAYED` -> `Spayed Female`
  - unknown/blank -> `Unknown`
- Condition mapped to frontend filter vocabulary:
  - `NORMAL`/`HEALTHY` -> `Normal`
  - `INJ*` -> `Injured`
  - `ILL*`/`MED*`/`SICK*` -> `Sick`
  - `NURSING` -> `Nursing`
  - `AGED` -> `Aged`
  - others -> `Other`
- Datetime standardized to US-style date strings (to preserve existing SQL chart logic compatibility).

### 3) Non-equivalent or partially missing fields handled carefully
- Breed:
  - Long Beach file does not provide breed. `Intake_Breed` and `Outcome_Breed` are left blank there.
- Coordinates:
  - Long Beach provides real `latitude`/`longitude`, mapped into `Intake_Lat`/`Intake_Lng`.
  - Austin and San Jose do not provide normalized coordinates in these source files, so `Intake_Lat`/`Intake_Lng` remain blank for them at ingest time.
- Age:
  - Austin already has age strings.
  - San Jose has `Age` and was normalized.
  - Long Beach has no direct age field; age was computed from `DOB` and `Intake Date` when possible, otherwise `Unknown`.
- Outcome-side sex/age:
  - Long Beach and San Jose lack explicit outcome sex/age columns. Outcome sex falls back to intake sex; outcome age remains blank.

### 4) Outcome target harmonization (for analytics + ML)
`Target_Outcome` was mapped from source-specific labels:
- Adoption-like -> `Adoption`
- Euthanasia-like (`EUTH*`) -> `Euthanasia`
- Return-to-owner-like (`RETURN TO OWNER`, `RTO`) -> `Return to Owner`
- Transfer-like (`TRANSFER`, `RESCUE`, `TRANSPORT`) -> `Transfer`
- all other known outcomes -> `Other`
- missing outcome -> `Unknown`

## Data Quality Notes
- Missing intake breed by source:
  - Austin: 0
  - Long Beach: 53,114 (all rows)
  - San Jose: 0
- Coordinate availability by source (`Intake_Lat`/`Intake_Lng`):
  - Austin: 0 / 76,940
  - Long Beach: 53,114 / 53,114
  - San Jose: 0 / 9,910
- Missing/unknown intake age by source:
  - Austin: 0
  - Long Beach: 6,862
  - San Jose: 0
- Missing outcome datetime by source:
  - Austin: 0
  - Long Beach: 188
  - San Jose: 442

## Deduplication Policy
Deduplication key:
- `Data_Source + Animal_ID + Intake_DateTime + Outcome_DateTime + Raw_Outcome_Type`

This avoids accidental double counting while preserving legitimate repeated intakes/outcomes across time.

## Files/Code Updated for Merge
- `ml_service/process_data.py` (rewritten to build unified dataset from all 3 sources)
- `ml_service/geocode_locations.py` (updated to geocode `Intake_Found_Location` across cities into `geo_cache`)
- `data/all_records_merged.csv` (new merged output)
- `backend/shelter.db` (reloaded `animals` table with merged data)
- `ml_service/processed_data.csv` (regenerated ML training input)
