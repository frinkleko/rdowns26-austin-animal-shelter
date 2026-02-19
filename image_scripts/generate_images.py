import csv
import os
import sys
import json
import time
import base64
import requests

OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions"
OPENROUTER_API_KEY = ""

MODEL = "google/gemini-2.5-flash-image"
VL_MODEL = "google/gemini-3-flash-preview"

MERGED_CSV = os.path.join("data", "all_records_merged.csv")
OUTPUT_DIR = "images"

COL_ID    = "Animal_ID"
COL_TYPE  = "Intake_Animal_Type"
COL_BREED = "Intake_Breed"
COL_COLOR = "Intake_Color"
COL_SEX   = "Intake_Sex_upon_Intake"
COL_AGE   = "Intake_Age_upon_Intake"
COL_COND  = "Intake_Intake_Condition"
COL_NAME  = "Intake_Name"
COL_ALBUM = "album_file"


def build_prompt(row, image_description=""):
    animal_type = row.get(COL_TYPE, "").strip() or "animal"
    breed       = row.get(COL_BREED, "").strip() or "mixed breed"
    color       = row.get(COL_COLOR, "").strip() or "unknown color"
    sex         = row.get(COL_SEX, "").strip() or "unknown sex"
    age         = row.get(COL_AGE, "").strip() or "unknown age"
    condition   = row.get(COL_COND, "").strip() or "normal"
    name        = row.get(COL_NAME, "").strip()
    ref_url     = row.get(COL_ALBUM, "").strip()

    # Parse sex into readable form
    sex_desc = sex.lower()
    if "intact male" in sex_desc:
        sex_readable = "unneutered male"
    elif "neutered male" in sex_desc:
        sex_readable = "neutered male"
    elif "intact female" in sex_desc:
        sex_readable = "unspayed female"
    elif "spayed female" in sex_desc:
        sex_readable = "spayed female"
    elif "male" in sex_desc:
        sex_readable = "male"
    elif "female" in sex_desc:
        sex_readable = "female"
    else:
        sex_readable = sex

    breed_lower = breed.lower()
    if any(b in breed_lower for b in ["pit bull", "labrador", "shepherd", "rottweiler",
                                       "mastiff", "dane", "retriever", "husky", "akita"]):
        size_desc = "large-sized"
    elif any(b in breed_lower for b in ["chihuahua", "dachshund", "pomeranian", "yorkshire",
                                         "maltese", "shih tzu", "toy", "miniature"]):
        size_desc = "small-sized"
    else:
        size_desc = "medium-sized"

    cond_map = {
        "normal": "healthy and alert",
        "injured": "with a minor injury but recovering",
        "sick": "resting quietly",
        "nursing": "nursing or caring for young",
        "aged": "older and calm",
        "neonatal": "very young, newborn",
        "feral": "alert and cautious",
    }
    cond_desc = cond_map.get(condition.lower(), "in good condition")

    age_desc = age.lower() if age else "unknown age"
    if "year" in age_desc:
        life_stage = "adult"
    elif "month" in age_desc:
        life_stage = "young"
    elif "week" in age_desc or "day" in age_desc:
        life_stage = "baby"
    else:
        life_stage = ""

    # Build the detailed user prompt
    parts = [
        f"Generate a realistic adoption portrait photo of a {size_desc} {animal_type.lower()}.",
        f"Breed: {breed}.",
        f"Color/coat: {color}.",
        f"Sex: {sex_readable}.",
        f"Age: {age_desc} ({life_stage} {animal_type.lower()})." if life_stage else f"Age: {age_desc}.",
        f"The animal appears {cond_desc}.",
    ]

    if name:
        parts.append(f"The pet's name is {name} — try to capture its personality.")

    if image_description:
        parts.append(
            f"Reference photo description: {image_description}. "
            "Use this as visual inspiration for the overall pose and setting, "
            "but match the specific traits described above."
        )

    user_prompt = " ".join(parts)

    return user_prompt, ref_url


def describe_image(image_url):
    if not image_url or not image_url.startswith("http"):
        return ""

    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
    }

    payload = {
        "model": VL_MODEL,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "image_url", "image_url": {"url": image_url}},
                    {
                        "type": "text",
                        "text": (
                            "Describe this animal photo in 2-3 sentences for an image generation model. "
                            "Focus on: the animal's pose, body shape, fur texture, markings, "
                            "facial expression, and background/setting. Be specific and visual. "
                            "Do NOT include any text formatting, just plain description."
                        )
                    }
                ]
            }
        ],
        "max_tokens": 200,
    }

    try:
        response = requests.post(OPENROUTER_API_URL, headers=headers, json=payload, timeout=30)
        if response.status_code != 200:
            print(f"    [WARN] Vision API HTTP {response.status_code}: {response.text[:200]}")
            return ""
        result = response.json()
        if result.get("choices"):
            return result["choices"][0]["message"]["content"].strip()
    except Exception as e:
        print(f"    [WARN] Vision request failed: {e}")
    return ""


def generate_image_via_openrouter(user_prompt):
    """Call image generation model with text-only prompt. Returns image data or None."""
    headers = {
        "Authorization": f"Bearer {OPENROUTER_API_KEY}",
        "Content-Type": "application/json",
        "X-Title": "Animal Shelter Image Generator",
    }

    payload = {
        "model": MODEL,
        "messages": [
            {"role": "user", "content": user_prompt}
        ],
        "modalities": ["image"],
    }

    try:
        response = requests.post(OPENROUTER_API_URL, headers=headers, json=payload, timeout=120)

        if response.status_code != 200:
            print(f"    [ERROR] HTTP {response.status_code}: {response.text[:300]}")
            return None

        result = response.json()

        if not result.get("choices"):
            print(f"    [WARN] No choices in response")
            return None

        message = result["choices"][0]["message"]

        if message.get("images"):
            for image in message["images"]:
                image_url = image["image_url"]["url"]  # Base64 data URL
                return image_url

        # Fallback: check content for inline base64 or URL
        content = message.get("content", "")
        if isinstance(content, str):
            if content.startswith("data:image"):
                return content
            elif content.startswith("http"):
                return content.strip()

        print(f"    [WARN] No image found in response")
        return None

    except Exception as e:
        print(f"    [ERROR] Request failed: {e}")
        return None


def save_image(image_data, animal_id):
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    safe_id = animal_id.replace("/", "_").replace("\\", "_")
    filename = f"{safe_id}.png"
    filepath = os.path.join(OUTPUT_DIR, filename)

    if image_data.startswith("data:image"):
        try:
            b64_str = image_data.split(",", 1)[1] if "," in image_data else image_data
            with open(filepath, "wb") as f:
                f.write(base64.b64decode(b64_str))
        except Exception as e:
            print(f"    [ERROR] Failed to decode/save image: {e}")
            return None
    elif image_data.startswith("http"):
        try:
            resp = requests.get(image_data, timeout=30)
            with open(filepath, "wb") as f:
                f.write(resp.content)
        except Exception as e:
            print(f"    [ERROR] Failed to download generated image: {e}")
            return None
    else:
        try:
            with open(filepath, "wb") as f:
                f.write(base64.b64decode(image_data))
        except Exception as e:
            print(f"    [ERROR] Failed to decode/save image: {e}")
            return None

    return filepath


def main():
    print(f"Reading: {MERGED_CSV}")
    with open(MERGED_CSV, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        fieldnames = list(reader.fieldnames or [])
        rows = list(reader)
    print(f"  Records: {len(rows)}")
    if COL_ALBUM not in fieldnames:
        fieldnames.append(COL_ALBUM)

    # Skip rows whose album_file already points to a local generated image
    to_process = [i for i in range(len(rows))
                  if not rows[i].get(COL_ALBUM, "").startswith("images/")]

    print(f"  To generate: {len(to_process)}  (skipping {len(rows) - len(to_process)} already done)")

    success = 0
    failed = 0

    for count, idx in enumerate(to_process):
        row = rows[idx]
        animal_id = row.get(COL_ID, f"unknown_{idx}")
        breed = row.get(COL_BREED, "")
        color = row.get(COL_COLOR, "")
        animal_type = row.get(COL_TYPE, "")

        print(f"[{count + 1}/{len(to_process)}] {animal_id} — {animal_type} / {breed} / {color}")

        ref_url = row.get(COL_ALBUM, "").strip()
        image_desc = ""
        if ref_url and ref_url.startswith("http"):
            image_desc = describe_image(ref_url)
            if image_desc:
                print(f"  📷 Described: {image_desc[:80]}...")

        user_prompt, _ = build_prompt(row, image_description=image_desc)
        result = generate_image_via_openrouter(user_prompt)

        if result:
            # Save to disk and replace album_file with local path
            local_path = save_image(result, animal_id)
            if local_path:
                row[COL_ALBUM] = local_path
                success += 1
                print(f"  ✓ Saved: {local_path}")
            else:
                failed += 1
        else:
            failed += 1
            print(f"  ✗ Failed to generate")

        if count < len(to_process) - 1:
            time.sleep(1)

        # Periodic save (every 100 images) to avoid data loss
        if (count + 1) % 100 == 0:
            print(f"  [Checkpoint] Saving progress...")
            with open(MERGED_CSV, "w", encoding="utf-8", newline="") as f:
                writer = csv.DictWriter(f, fieldnames=fieldnames)
                writer.writeheader()
                writer.writerows(rows)

    print(f"\nSaving results to {MERGED_CSV}...")
    with open(MERGED_CSV, "w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    print(f"\nDone!")
    print(f"  Generated: {success}")
    print(f"  Failed:    {failed}")
    print(f"  Skipped:   {len(rows) - len(to_process)}")


if __name__ == "__main__":
    main()
