import csv
import math
import os
from collections import defaultdict

MERGED_CSV = os.path.join("../data", "all_records_merged.csv")
TAIWAN_CSV = "taiwan_data.csv"
COLOR_MAP = {
    "black": "黑色",
    "white": "白色",
    "brown": "棕色", "tan": "棕色", "chocolate": "棕色", "liver": "棕色",
    "sable": "棕色", "fawn": "棕色", "buff": "棕色",
    "orange": "黃色", "red": "黃色", "yellow": "黃色",
    "apricot": "黃色", "gold": "黃色", "cream": "米色",
    "gray": "灰色", "grey": "灰色", "blue": "灰色", "silver": "灰色",
    "brindle": "虎斑色", "tabby": "虎斑色",
    "calico": "三花色", "tortie": "三花色", "torbie": "三花色", "tricolor": "三花色",
    "merle": "花色",
    }

# Note: BREED_MAP is used with a longest-match-first strategy.
BREED_MAP = {
    "pit bull": "比特犬",
    "chihuahua": "吉娃娃",
    "labrador": "拉布拉多",
    "retriever": "獵犬",
    "german shepherd": "德國狼犬",
    "shepherd": "牧羊",
    "husky": "哈士奇",
    "siberian": "哈士奇",
    "poodle": "貴賓",
    "dachshund": "臘腸",
    "boxer": "拳師",
    "border collie": "邊境牧羊",
    "collie": "牧羊",
    "corgi": "柯基",
    "beagle": "米格魯",
    "bulldog": "鬥牛",
    "french bulldog": "法國鬥牛",
    "rottweiler": "羅威納",
    "great pyrenees": "大白熊",
    "jack russell": "傑克羅素",
    "terrier": "梗",
    "australian cattle": "澳洲牧牛",
    "shih tzu": "西施",
    "maltese": "馬爾濟斯",
    "yorkshire": "約克夏",
    "pomeranian": "博美",
    "golden retriever": "黃金獵犬",
    "schnauzer": "雪納瑞",
    "malinois": "比利時牧羊",
    "shiba": "柴犬",
    "akita": "秋田",
    "dalmatian": "大麥町",
    "bernese": "伯恩山",
    "weimaraner": "威瑪",
    "domestic shorthair": "混種貓",
    "domestic medium": "混種貓",
    "domestic longhair": "混種貓",
    "siamese": "暹羅貓",
    "persian": "波斯貓",
    "ragdoll": "布偶貓",
    "himalayan": "喜馬拉雅貓",
    "maine coon": "緬因貓",
    "bengal": "孟加拉貓",
    "russian blue": "俄羅斯藍貓",
    "abyssinian": "阿比西尼亞",
    "scottish fold": "蘇格蘭摺耳",
    "mix": "混種",
}

BIG_BREEDS = ["pit bull", "labrador", "shepherd", "rottweiler", "boxer",
              "husky", "mastiff", "dane", "retriever", "cattle dog",
              "catahoula", "malinois", "akita", "newfoundland", "pyrenees",
              "bernese", "weimaraner", "ridgeback", "wolfhound"]
SMALL_BREEDS = ["chihuahua", "dachshund", "pomeranian", "yorkshire",
                "maltese", "shih tzu", "poodle", "min pin", "papillon",
                "toy", "miniature", "bichon"]

SIZE_ORDER = {"SMALL": 0, "MEDIUM": 1, "BIG": 2}


def normalize_color(color_str):
    if not color_str:
        return set()
    parts = color_str.lower().replace("/", " ").replace("-", " ").split()
    tags = set()
    for part in parts:
        for key, val in COLOR_MAP.items():
            if key in part:
                tags.add(val)
                break
    return tags


def map_species(animal_type):
    t = (animal_type or "").strip().lower()
    return {"cat": "貓", "dog": "狗"}.get(t, "其他")


def map_sex(sex_str):
    s = (sex_str or "").lower()
    if "male" in s and "female" not in s:
        return "M"
    elif "female" in s:
        return "F"
    return "N"


def map_age(age_str):
    a = (age_str or "").lower()
    if any(x in a for x in ["day", "week", "month"]):
        return "CHILD"
    return "ADULT"


def infer_size(breed_str):
    breed = (breed_str or "").lower()
    for b in BIG_BREEDS:
        if b in breed:
            return "BIG"
    for b in SMALL_BREEDS:
        if b in breed:
            return "SMALL"
    return "MEDIUM"


def breed_to_tokens(breed_str):
    breed = (breed_str or "").lower()
    tokens = set()
    # Longest match first (e.g. "french bulldog" before "bulldog")
    for en, zh in sorted(BREED_MAP.items(), key=lambda x: -len(x[0])):
        if en in breed:
            tokens.add(zh)
            breed = breed.replace(en, "")  # consume matched part
    return tokens


def jaccard(set_a, set_b):
    """Jaccard similarity between two sets."""
    if not set_a and not set_b:
        return 0.5  # both unknown — mild positive
    if not set_a or not set_b:
        return 0.0
    inter = len(set_a & set_b)
    union = len(set_a | set_b)
    return inter / union if union > 0 else 0.0


def gaussian_kernel(d, sigma=1.0):
    return math.exp(-(d ** 2) / (2 * sigma ** 2))


def color_similarity(austin_tags, tw_color_str):
    tw_color = tw_color_str.strip()
    if not austin_tags and not tw_color:
        return 0.5

    # Build Taiwan color tag set by checking presence of known tags
    tw_tags = set()
    for val in set(COLOR_MAP.values()):
        if val in tw_color:
            tw_tags.add(val)
    if not tw_tags and tw_color:
        tw_tags = {tw_color}  # use raw string as tag

    base = jaccard(austin_tags, tw_tags)

    if austin_tags and tw_color:
        for at in austin_tags:
            if at and (at in tw_color or tw_color in at):
                base = max(base, 0.6)
                break

    return base


def sex_similarity(austin_sex, tw_sex_str):
    tw_sex = tw_sex_str.strip()
    if austin_sex == tw_sex:
        return 1.0
    if tw_sex == "N" or austin_sex == "N":
        return 0.3
    return 0.0


def age_similarity(austin_age, tw_age_str):
    tw_age = tw_age_str.strip()
    if not tw_age:
        return 0.3
    if austin_age == tw_age:
        return 1.0
    return 0.0


def size_similarity(austin_size, tw_body_str):
    tw_body = tw_body_str.strip()
    if tw_body not in SIZE_ORDER:
        return 0.3
    d = abs(SIZE_ORDER[austin_size] - SIZE_ORDER[tw_body])
    return gaussian_kernel(d, sigma=0.8)


def breed_similarity(austin_tokens, tw_variety_str):
    tw = (tw_variety_str or "").strip()
    if not austin_tokens and not tw:
        return 0.5
    if not austin_tokens or not tw:
        return 0.0

    # Token-level: check if any austin breed keyword appears in taiwan variety
    token_score = 0.0
    matches = sum(1 for t in austin_tokens if t in tw)
    if matches > 0:
        token_score = matches / max(len(austin_tokens), 1)

    # Bonus for "mix/混種" — both being mixed breeds is a soft positive
    if "混種" in austin_tokens and "混種" in tw:
        token_score = max(token_score, 0.4)
    return min(token_score, 1.0)


# Weights control relative importance
W_COLOR = 3.0
W_SEX   = 1.5
W_AGE   = 1.5
W_SIZE  = 2.0
W_BREED = 2.0
W_TOTAL = W_COLOR + W_SEX + W_AGE + W_SIZE + W_BREED


def compute_score(color_tags, sex, age, size, breed_tokens, tw):
    """Combined nonlinear similarity score in [0, 1]."""
    sc = color_similarity(color_tags, tw["animal_colour"])
    ss = sex_similarity(sex, tw["animal_sex"])
    sa = age_similarity(age, tw["animal_age"])
    sz = size_similarity(size, tw["animal_bodytype"])
    sb = breed_similarity(breed_tokens, tw["animal_Variety"])

    # Weighted geometric-arithmetic hybrid:
    eps = 1e-6
    scores = [
        (W_COLOR, sc),
        (W_SEX,   ss),
        (W_AGE,   sa),
        (W_SIZE,  sz),
        (W_BREED, sb),
    ]

    # Geometric mean component (nonlinear — bad dims drag score down)
    log_sum = sum(w * math.log(max(s, eps)) for w, s in scores)
    geo = math.exp(log_sum / W_TOTAL)

    # Arithmetic mean component (linear baseline)
    arith = sum(w * s for w, s in scores) / W_TOTAL
    return 0.6 * geo + 0.4 * arith


def main():
    print(f"Reading Taiwan data: {TAIWAN_CSV}")
    with open(TAIWAN_CSV, encoding="utf-8") as f:
        tw_all = list(csv.DictReader(f))
    tw_with_pic = [r for r in tw_all if r.get("album_file", "").strip()]
    print(f"  Total: {len(tw_all)}, with photos: {len(tw_with_pic)}")

    tw_by_species = defaultdict(list)
    for r in tw_with_pic:
        tw_by_species[r["animal_kind"].strip()].append(r)
    for k, v in tw_by_species.items():
        print(f"  {k}: {len(v)}")

    print(f"\nReading: {MERGED_CSV}")
    with open(MERGED_CSV, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames = list(reader.fieldnames or [])
        rows = list(reader)
    print(f"  Records: {len(rows)}")

    # Column names
    COL_TYPE  = "Intake_Animal_Type"
    COL_COLOR = "Intake_Color"
    COL_SEX   = "Intake_Sex_upon_Intake"
    COL_AGE   = "Intake_Age_upon_Intake"
    COL_BREED = "Intake_Breed"

    # Group rows by species
    rows_by_species = defaultdict(list)
    for row in rows:
        species = map_species(row.get(COL_TYPE, ""))
        rows_by_species[species].append(row)

    print("\nMatching (nonlinear scoring with breed similarity)...")
    total_score = 0.0
    # Initialize album_file to empty
    for row in rows:
        row["album_file"] = ""

    assignments = []
    for tw_idx, tw in enumerate(tw_with_pic):
        species = tw["animal_kind"].strip()
        candidates = rows_by_species.get(species, [])
        best_score = -1.0
        best_row = None
        for row in candidates:
            color_tags = normalize_color(row.get(COL_COLOR, ""))
            sex = map_sex(row.get(COL_SEX, ""))
            age = map_age(row.get(COL_AGE, ""))
            size = infer_size(row.get(COL_BREED, ""))
            breed_tokens = breed_to_tokens(row.get(COL_BREED, ""))
            s = compute_score(color_tags, sex, age, size, breed_tokens, tw)
            if s > best_score:
                best_score = s
                best_row = row
        if best_row is not None:
            row_idx = rows.index(best_row)
            assignments.append((best_score, tw_idx, row_idx))
        if (tw_idx + 1) % 100 == 0:
            print(f"  Processed {tw_idx + 1}/{len(tw_with_pic)} Taiwan images")

    # Sort by score descending
    assignments.sort(reverse=True)
    print(f"  Found {len(assignments)} potential assignments")
    assigned_rows = set()
    for score, tw_idx, row_idx in assignments:
        if row_idx not in assigned_rows:
            rows[row_idx]["album_file"] = tw_with_pic[tw_idx]["album_file"]
            assigned_rows.add(row_idx)
            total_score += score

    IMAGES_CSV = os.path.join("../data", "images.csv")
    with open(IMAGES_CSV, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["animal_id", "album_file"])
        writer.writeheader()
        for row in rows:
            writer.writerow({
                "animal_id": row.get("Animal_ID", ""),
                "album_file": row.get("album_file", ""),
            })

    avg_score = total_score / len(assigned_rows) if assigned_rows else 0.0
    matched = len(assigned_rows)
    print(f"\nDone! Wrote {len(rows)} rows -> {IMAGES_CSV}")
    print(f"  Records with photos: {matched}/{len(rows)}")
    print(f"  Average similarity:  {avg_score:.4f}  (range 0.0 - 1.0)")

    # Samples
    print("\nSamples:")
    for r in rows[:5]:
        print(f"  {r.get('Animal_ID','')} | {r.get(COL_TYPE,'')} | "
              f"{r.get(COL_BREED,'')[:25]:25s} | {r.get(COL_COLOR,''):15s} "
              f"-> {r.get('album_file','')[:65]}")


if __name__ == "__main__":
    main()
