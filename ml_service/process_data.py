import csv
import os
import sqlite3
from datetime import datetime
from collections import Counter

# Define paths
DATA_DIR = "../data"
ALL_RECORDS_PATH = os.path.join(DATA_DIR, "all_records.csv")
LONGBEACH_PATH = os.path.join(DATA_DIR, "animal-shelter-intakes-and-outcomes_longbeach.csv")
SANJOSE_PATH = os.path.join(DATA_DIR, "animalshelterdata_fy2526_sanjoze.csv")
DB_PATH = "../backend/shelter.db"
PROCESSED_DATA_PATH = "processed_data.csv"
MERGED_DATA_PATH = os.path.join(DATA_DIR, "all_records_merged.csv")
IMAGES_CSV_PATH = os.path.join(DATA_DIR, "images.csv")

CANONICAL_COLUMNS = [
    "Animal_ID",
    "Intake_Name",
    "Intake_DateTime",
    "Intake_MonthYear",
    "Intake_Found_Location",
    "Intake_Intake_Type",
    "Intake_Intake_Condition",
    "Intake_Animal_Type",
    "Intake_Sex_upon_Intake",
    "Intake_Age_upon_Intake",
    "Intake_Breed",
    "Intake_Color",
    "Outcome_Name",
    "Outcome_DateTime",
    "Outcome_MonthYear",
    "Outcome_Date_of_Birth",
    "Outcome_Outcome_Type",
    "Outcome_Outcome_Subtype",
    "Outcome_Animal_Type",
    "Outcome_Sex_upon_Outcome",
    "Outcome_Age_upon_Outcome",
    "Outcome_Breed",
    "Outcome_Color",
    "Target_Outcome",
    "Intake_Lat",
    "Intake_Lng",
    "Data_Source",
    "City",
    "Source_Record_ID",
    "Raw_Intake_Type",
    "Raw_Intake_Condition",
    "Raw_Outcome_Type",
    "album_file",
]

ML_COLUMNS = [
    "Animal_ID",
    "Intake_Animal_Type",
    "Intake_Age_upon_Intake",
    "Intake_Sex_upon_Intake",
    "Intake_Breed",
    "Intake_Color",
    "Intake_Intake_Condition",
    "Target_Outcome",
]


def clean(value):
    if value is None:
        return ""
    s = str(value).strip()
    if s.upper() in {"", "NULL", "NONE", "NAN"}:
        return ""
    return s


def read_csv_rows(path):
    last_error = None
    for encoding in ("utf-8-sig", "latin1"):
        try:
            with open(path, newline="", encoding=encoding, errors="strict") as f:
                reader = csv.DictReader(f)
                return list(reader)
        except UnicodeDecodeError as err:
            last_error = err
            continue
    raise RuntimeError(f"Failed to decode CSV {path}: {last_error}")


def parse_dt(value):
    v = clean(value)
    if not v:
        return None
    fmts = [
        "%Y-%m-%d %H:%M:%S",
        "%Y-%m-%d",
        "%m/%d/%Y %I:%M:%S %p",
        "%m/%d/%Y",
    ]
    for fmt in fmts:
        try:
            return datetime.strptime(v, fmt)
        except ValueError:
            continue
    return None


def normalize_datetime(value):
    raw = clean(value)
    if not raw:
        return ""
    dt = parse_dt(raw)
    if not dt:
        return raw
    if " " in raw:
        return dt.strftime("%m/%d/%Y %I:%M:%S %p")
    return dt.strftime("%m/%d/%Y")


def normalize_monthyear(value, fallback_datetime):
    raw = clean(value)
    if raw:
        dt = parse_dt(raw)
        if dt:
            return dt.strftime("%m/%d/%Y")
        return raw
    dt = parse_dt(fallback_datetime)
    if dt:
        return dt.strftime("%m/%d/%Y")
    return ""


def normalize_animal_type(value):
    v = clean(value).upper()
    if v == "DOG":
        return "Dog"
    if v == "CAT":
        return "Cat"
    if v == "BIRD":
        return "Bird"
    if v == "LIVESTOCK":
        return "Livestock"
    if not v:
        return "Other"
    return "Other"


def normalize_sex(value):
    v = clean(value).upper()
    if not v:
        return "Unknown"
    if v in {"INTACT MALE", "MALE"}:
        return "Intact Male"
    if v in {"INTACT FEMALE", "FEMALE"}:
        return "Intact Female"
    if v in {"NEUTERED", "NEUTERED MALE"}:
        return "Neutered Male"
    if v in {"SPAYED", "SPAYED FEMALE"}:
        return "Spayed Female"
    if "MALE" in v and "FEMALE" not in v:
        return "Intact Male"
    if "FEMALE" in v:
        return "Intact Female"
    if "NEUTER" in v:
        return "Neutered Male"
    if "SPAY" in v:
        return "Spayed Female"
    if "UNKNOWN" in v:
        return "Unknown"
    return clean(value).title()


def normalize_condition(value):
    v = clean(value).upper()
    if not v:
        return "Other"
    if "NORMAL" in v or "HEALTHY" in v:
        return "Normal"
    if "INJUR" in v:
        return "Injured"
    if "ILL" in v or "SICK" in v or "MED" in v:
        return "Sick"
    if "NURSING" in v:
        return "Nursing"
    if "AGED" in v:
        return "Aged"
    if "FERAL" in v:
        return "Other"
    return "Other"


def normalize_title(value):
    v = clean(value)
    return v.title() if v else ""


def normalize_color(primary, secondary=""):
    p = clean(primary)
    s = clean(secondary)
    if p and s:
        return f"{p.title()}/{s.title()}"
    if p:
        return p.title()
    if s:
        return s.title()
    return ""


def normalize_intake_type(value):
    return normalize_title(value)


def normalize_outcome(value):
    return normalize_title(value)


def map_target_outcome(outcome):
    v = clean(outcome).upper()
    if not v:
        return "Unknown"
    if "ADOPT" in v:
        return "Adoption"
    if "EUTH" in v:
        return "Euthanasia"
    if "RETURN TO OWNER" in v or v == "RTO":
        return "Return to Owner"
    if "TRANSFER" in v or "RESCUE" in v or "TRANSPORT" in v:
        return "Transfer"
    return "Other"


def compute_age_at_intake(intake_date, dob):
    intake_dt = parse_dt(intake_date)
    dob_dt = parse_dt(dob)
    if not intake_dt or not dob_dt:
        return ""
    days = (intake_dt.date() - dob_dt.date()).days
    if days < 0:
        return ""
    if days < 30:
        return f"{days} day" if days == 1 else f"{days} days"
    if days < 365:
        months = max(1, days // 30)
        return f"{months} month" if months == 1 else f"{months} months"
    years = max(1, days // 365)
    return f"{years} year" if years == 1 else f"{years} years"


def normalize_age(value, intake_date="", dob=""):
    v = clean(value)
    if v:
        vl = v.lower().replace("years", "year").replace("months", "month").replace("weeks", "week")
        return vl
    computed = compute_age_at_intake(intake_date, dob)
    if computed:
        return computed
    return "Unknown"


def normalize_city(value, default_city):
    v = clean(value).upper()
    if "AUSTIN" in v:
        return "Austin"
    if "LONG BEACH" in v:
        return "Long Beach"
    if "SAN JOSE" in v:
        return "San Jose"
    return default_city


def normalize_coordinate(value):
    v = clean(value)
    if not v:
        return ""
    try:
        num = float(v)
        # Basic sanity guard for placeholder / invalid values.
        if abs(num) < 0.000001:
            return ""
        return str(num)
    except ValueError:
        return ""


def map_from_all_records(row):
    intake_dt = normalize_datetime(row.get("DateTime_intake"))
    outcome_dt = normalize_datetime(row.get("DateTime_outcome"))
    outcome_type = normalize_outcome(row.get("Outcome_Type"))
    intake_type_raw = clean(row.get("Intake_Type"))
    intake_cond_raw = clean(row.get("IntakeCondition"))

    return {
        "Animal_ID": clean(row.get("Animal ID")),
        "Intake_Name": clean(row.get("Name_intake")),
        "Intake_DateTime": intake_dt,
        "Intake_MonthYear": normalize_monthyear(row.get("MonthYear_intake"), intake_dt),
        "Intake_Found_Location": clean(row.get("Found_Location")),
        "Intake_Intake_Type": normalize_intake_type(intake_type_raw),
        "Intake_Intake_Condition": normalize_condition(intake_cond_raw),
        "Intake_Animal_Type": normalize_animal_type(row.get("Animal_Type_intake")),
        "Intake_Sex_upon_Intake": normalize_sex(row.get("Sex")),
        "Intake_Age_upon_Intake": normalize_age(row.get("Age")),
        "Intake_Breed": normalize_title(row.get("Breed_intake")),
        "Intake_Color": normalize_title(row.get("Color_intake")),
        "Outcome_Name": clean(row.get("Name_outcome")) or clean(row.get("Name_intake")),
        "Outcome_DateTime": outcome_dt,
        "Outcome_MonthYear": normalize_monthyear(row.get("MonthYear_outcome"), outcome_dt),
        "Outcome_Date_of_Birth": "",
        "Outcome_Outcome_Type": outcome_type,
        "Outcome_Outcome_Subtype": normalize_title(row.get("Outcome_Subtype")),
        "Outcome_Animal_Type": normalize_animal_type(row.get("Animal_Type_intake")),
        "Outcome_Sex_upon_Outcome": normalize_sex(row.get("Sex_upon_Outcome")),
        "Outcome_Age_upon_Outcome": normalize_age(row.get("Age_upon_Outcome")),
        "Outcome_Breed": normalize_title(row.get("Breed_intake")),
        "Outcome_Color": normalize_title(row.get("Color_intake")),
        "Target_Outcome": map_target_outcome(outcome_type),
        "Intake_Lat": "",
        "Intake_Lng": "",
        "Data_Source": "Austin_All_Records",
        "City": "Austin",
        "Source_Record_ID": clean(row.get("")),
        "Raw_Intake_Type": intake_type_raw,
        "Raw_Intake_Condition": intake_cond_raw,
        "Raw_Outcome_Type": clean(row.get("Outcome_Type")),
    }


def map_from_longbeach(row):
    intake_dt = normalize_datetime(row.get("Intake Date"))
    outcome_dt = normalize_datetime(row.get("Outcome Date"))
    outcome_type = normalize_outcome(row.get("Outcome Type"))
    intake_type_raw = clean(row.get("Intake Type"))
    intake_cond_raw = clean(row.get("Intake Condition"))
    location = clean(row.get("Crossing"))
    jurisdiction = clean(row.get("Jurisdiction"))
    if location and jurisdiction:
        full_location = f"{location}, {jurisdiction}"
    else:
        full_location = location or jurisdiction

    return {
        "Animal_ID": clean(row.get("Animal ID")),
        "Intake_Name": clean(row.get("Animal Name")),
        "Intake_DateTime": intake_dt,
        "Intake_MonthYear": normalize_monthyear("", intake_dt),
        "Intake_Found_Location": full_location,
        "Intake_Intake_Type": normalize_intake_type(intake_type_raw),
        "Intake_Intake_Condition": normalize_condition(intake_cond_raw),
        "Intake_Animal_Type": normalize_animal_type(row.get("Animal Type")),
        "Intake_Sex_upon_Intake": normalize_sex(row.get("Sex")),
        "Intake_Age_upon_Intake": normalize_age("", intake_date=row.get("Intake Date"), dob=row.get("DOB")),
        "Intake_Breed": "",
        "Intake_Color": normalize_color(row.get("Primary Color"), row.get("Secondary Color")),
        "Outcome_Name": clean(row.get("Animal Name")),
        "Outcome_DateTime": outcome_dt,
        "Outcome_MonthYear": normalize_monthyear("", outcome_dt),
        "Outcome_Date_of_Birth": normalize_datetime(row.get("DOB")),
        "Outcome_Outcome_Type": outcome_type,
        "Outcome_Outcome_Subtype": normalize_title(row.get("Outcome Subtype")),
        "Outcome_Animal_Type": normalize_animal_type(row.get("Animal Type")),
        "Outcome_Sex_upon_Outcome": normalize_sex(row.get("Sex")),
        "Outcome_Age_upon_Outcome": "",
        "Outcome_Breed": "",
        "Outcome_Color": normalize_color(row.get("Primary Color"), row.get("Secondary Color")),
        "Target_Outcome": map_target_outcome(outcome_type),
        "Intake_Lat": normalize_coordinate(row.get("latitude")),
        "Intake_Lng": normalize_coordinate(row.get("longitude")),
        "Data_Source": "LongBeach_OpenData",
        "City": normalize_city(jurisdiction, "Long Beach"),
        "Source_Record_ID": clean(row.get("Kennel ID")),
        "Raw_Intake_Type": intake_type_raw,
        "Raw_Intake_Condition": intake_cond_raw,
        "Raw_Outcome_Type": clean(row.get("Outcome Type")),
    }


def map_from_sanjose(row):
    intake_dt = normalize_datetime(row.get("IntakeDate"))
    outcome_dt = normalize_datetime(row.get("OutcomeDate"))
    outcome_type = normalize_outcome(row.get("OutcomeType"))
    intake_type_raw = clean(row.get("IntakeType"))
    intake_cond_raw = clean(row.get("IntakeCondition"))
    location = clean(row.get("Crossing"))
    jurisdiction = clean(row.get("Jurisdiction"))
    if location and jurisdiction:
        full_location = f"{location}, {jurisdiction}"
    else:
        full_location = location or jurisdiction

    return {
        "Animal_ID": clean(row.get("AnimalID")),
        "Intake_Name": clean(row.get("AnimalName")),
        "Intake_DateTime": intake_dt,
        "Intake_MonthYear": normalize_monthyear("", intake_dt),
        "Intake_Found_Location": full_location,
        "Intake_Intake_Type": normalize_intake_type(intake_type_raw),
        "Intake_Intake_Condition": normalize_condition(intake_cond_raw),
        "Intake_Animal_Type": normalize_animal_type(row.get("AnimalType")),
        "Intake_Sex_upon_Intake": normalize_sex(row.get("Sex")),
        "Intake_Age_upon_Intake": normalize_age(row.get("Age"), intake_date=row.get("IntakeDate"), dob=row.get("DOB")),
        "Intake_Breed": normalize_title(row.get("PrimaryBreed")),
        "Intake_Color": normalize_color(row.get("PrimaryColor"), row.get("SecondaryColor")),
        "Outcome_Name": clean(row.get("AnimalName")),
        "Outcome_DateTime": outcome_dt,
        "Outcome_MonthYear": normalize_monthyear("", outcome_dt),
        "Outcome_Date_of_Birth": normalize_datetime(row.get("DOB")),
        "Outcome_Outcome_Type": outcome_type,
        "Outcome_Outcome_Subtype": normalize_title(row.get("OutcomeSubtype")),
        "Outcome_Animal_Type": normalize_animal_type(row.get("AnimalType")),
        "Outcome_Sex_upon_Outcome": normalize_sex(row.get("Sex")),
        "Outcome_Age_upon_Outcome": "",
        "Outcome_Breed": normalize_title(row.get("PrimaryBreed")),
        "Outcome_Color": normalize_color(row.get("PrimaryColor"), row.get("SecondaryColor")),
        "Target_Outcome": map_target_outcome(outcome_type),
        "Intake_Lat": "",
        "Intake_Lng": "",
        "Data_Source": "SanJose_OpenData_FY2526",
        "City": normalize_city(jurisdiction, "San Jose"),
        "Source_Record_ID": clean(row.get("AnimalID")),
        "Raw_Intake_Type": intake_type_raw,
        "Raw_Intake_Condition": intake_cond_raw,
        "Raw_Outcome_Type": clean(row.get("OutcomeType")),
    }


def load_and_clean_data():
    print("Loading and harmonizing data from all sources...")
    if not os.path.exists(ALL_RECORDS_PATH):
        raise FileNotFoundError(f"Missing required file: {ALL_RECORDS_PATH}")
    if not os.path.exists(LONGBEACH_PATH):
        raise FileNotFoundError(f"Missing required file: {LONGBEACH_PATH}")
    if not os.path.exists(SANJOSE_PATH):
        raise FileNotFoundError(f"Missing required file: {SANJOSE_PATH}")

    source_loaders = [
        ("Austin", ALL_RECORDS_PATH, map_from_all_records),
        ("Long Beach", LONGBEACH_PATH, map_from_longbeach),
        ("San Jose", SANJOSE_PATH, map_from_sanjose),
    ]

    merged_rows = []
    seen = set()
    source_counts = Counter()

    for source_name, path, mapper in source_loaders:
        rows = read_csv_rows(path)
        print(f"Loaded {len(rows)} rows from {source_name}: {path}")
        for row in rows:
            mapped = mapper(row)
            dedupe_key = (
                mapped.get("Data_Source", ""),
                mapped.get("Animal_ID", ""),
                mapped.get("Intake_DateTime", ""),
                mapped.get("Outcome_DateTime", ""),
                mapped.get("Raw_Outcome_Type", ""),
            )
            if dedupe_key in seen:
                continue
            seen.add(dedupe_key)
            merged_rows.append(mapped)
            source_counts[mapped["Data_Source"]] += 1

    print("Harmonized row counts by source:")
    for source, count in source_counts.items():
        print(f"  - {source}: {count}")

    # Deduplicate by Animal_ID, keeping the most recent record
    print(f"Total rows before Animal_ID dedup: {len(merged_rows)}")
    best_by_id = {}
    for row in merged_rows:
        aid = row.get("Animal_ID", "")
        if not aid:
            continue
        existing = best_by_id.get(aid)
        if existing is None:
            best_by_id[aid] = row
        else:
            # Keep the row with the most recent outcome, then intake
            min_dt = datetime.min
            new_outcome = parse_dt(row.get("Outcome_DateTime", "")) or min_dt
            old_outcome = parse_dt(existing.get("Outcome_DateTime", "")) or min_dt
            new_intake = parse_dt(row.get("Intake_DateTime", "")) or min_dt
            old_intake = parse_dt(existing.get("Intake_DateTime", "")) or min_dt
            if (new_outcome, new_intake) > (old_outcome, old_intake):
                best_by_id[aid] = row
    merged_rows = list(best_by_id.values())
    print(f"Total rows after Animal_ID dedup: {len(merged_rows)}")

    return merged_rows


def load_image_map():
    if not os.path.exists(IMAGES_CSV_PATH):
        print(f"Warning: {IMAGES_CSV_PATH} not found, album_file will be empty.")
        return {}
    rows = read_csv_rows(IMAGES_CSV_PATH)
    mapping = {}
    for row in rows:
        aid = clean(row.get("animal_id", ""))
        url = clean(row.get("album_file", ""))
        if aid:
            mapping[aid] = url
    print(f"Loaded {len(mapping)} image mappings from {IMAGES_CSV_PATH}")
    return mapping


def save_merged_csv(rows):
    print(f"Saving merged CSV to {MERGED_DATA_PATH}...")
    with open(MERGED_DATA_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=CANONICAL_COLUMNS)
        writer.writeheader()
        writer.writerows(rows)
    print(f"Saved merged CSV with {len(rows)} rows.")


def save_to_sqlite(rows):
    print(f"Saving {len(rows)} rows to SQLite at {DB_PATH}...")
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    cur.execute("DROP TABLE IF EXISTS animals")
    col_defs = ", ".join([f'"{c}" TEXT' for c in CANONICAL_COLUMNS])
    cur.execute(f"CREATE TABLE animals ({col_defs})")

    placeholders = ",".join(["?"] * len(CANONICAL_COLUMNS))
    insert_sql = f"INSERT INTO animals ({','.join(CANONICAL_COLUMNS)}) VALUES ({placeholders})"
    payload = [[row.get(c, "") for c in CANONICAL_COLUMNS] for row in rows]
    cur.executemany(insert_sql, payload)

    cur.execute("CREATE INDEX IF NOT EXISTS idx_animals_type ON animals(Intake_Animal_Type)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_animals_outcome ON animals(Target_Outcome)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_animals_city ON animals(City)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_animals_dt ON animals(Outcome_DateTime)")

    conn.commit()
    conn.close()
    print("Saved to DB successfully.")


def save_for_ml(rows):
    print(f"Saving ML features to {PROCESSED_DATA_PATH}...")
    with open(PROCESSED_DATA_PATH, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=ML_COLUMNS)
        writer.writeheader()
        for row in rows:
            # Keep rows with target labels only
            if row.get("Target_Outcome") in {"Adoption", "Euthanasia", "Return to Owner", "Transfer", "Other"}:
                writer.writerow({k: row.get(k, "") for k in ML_COLUMNS})
    print("Saved ML features successfully.")


def print_summary(rows):
    by_city = Counter([r.get("City", "Unknown") for r in rows])
    by_outcome = Counter([r.get("Target_Outcome", "Unknown") for r in rows])
    print("Summary by city:")
    for city, count in by_city.items():
        print(f"  - {city}: {count}")
    print("Summary by target outcome:")
    for outcome, count in by_outcome.items():
        print(f"  - {outcome}: {count}")


if __name__ == "__main__":
    merged_rows = load_and_clean_data()
    image_map = load_image_map()
    for row in merged_rows:
        row["album_file"] = image_map.get(row.get("Animal_ID", ""), "")

    save_merged_csv(merged_rows)
    save_to_sqlite(merged_rows)
    save_for_ml(merged_rows)
    print_summary(merged_rows)
