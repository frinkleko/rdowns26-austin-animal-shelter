import sqlite3
import requests
import time
import argparse

DB_PATH = "../backend/shelter.db"
API_URL = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "pets-go-home-geocoder/1.0"

def get_db_connection():
    return sqlite3.connect(DB_PATH)

def init_db():
    conn = get_db_connection()
    c = conn.cursor()
    # Create a table to cache our geocoding results
    c.execute('''
        CREATE TABLE IF NOT EXISTS geo_cache (
            address TEXT PRIMARY KEY,
            lat REAL,
            lng REAL,
            score REAL
        )
    ''')
    conn.commit()
    conn.close()

def get_top_locations(limit=500):
    conn = get_db_connection()
    c = conn.cursor()
    # Get most frequent non-empty locations that aren't already geocoded.
    c.execute(f'''
        SELECT Intake_Found_Location, City, COUNT(*) as cnt
        FROM animals
        WHERE Intake_Found_Location IS NOT NULL
          AND TRIM(Intake_Found_Location) != ''
          AND Intake_Found_Location NOT IN (SELECT address FROM geo_cache)
        GROUP BY Intake_Found_Location, City
        ORDER BY cnt DESC
        LIMIT {limit}
    ''')
    rows = c.fetchall()
    conn.close()
    return rows

def geocode_address(address, city):
    # Use a generic geocoder so all city datasets can be handled.
    def get_state_for_city(city):
        city = (city or '').strip().lower()
        if city == 'austin':
            return 'TX'
        elif city in ('long beach', 'san jose'):
            return 'CA'
        return ''

    # 过滤无效描述
    if not address or 'BORN IN SHELTER' in address.upper() or 'UNKNOWN' in address.upper():
        return None, None, 0

    query = address.strip()
    state = get_state_for_city(city)
    if city:
        if city.lower() not in query.lower():
            if state:
                query = f"{query}, {city}, {state}, USA"
            else:
                query = f"{query}, {city}, USA"
        else:
            if state:
                query = f"{query}, {state}, USA"
            else:
                query = f"{query}, USA"
    else:
        query = f"{query}, USA"

    params = {
        'q': query,
        'format': 'jsonv2',
        'limit': 1,
        'addressdetails': 0,
    }
    headers = {'User-Agent': USER_AGENT}

    try:
        response = requests.get(API_URL, params=params, headers=headers, timeout=12)
        response.raise_for_status()
        data = response.json()

        if data and len(data) > 0:
            candidate = data[0]
            lat = float(candidate.get('lat'))
            lng = float(candidate.get('lon'))
            score = float(candidate.get('importance', 0))
            return lat, lng, score
        return None, None, 0
    except Exception as e:
        print(f"Error geocoding {query}: {e}")
        return None, None, 0

def run(limit=500, sleep_seconds=1.0):
    init_db()
    locations = get_top_locations(limit)
    print(f"Found {len(locations)} locations to geocode...", flush=True)

    conn = get_db_connection()
    c = conn.cursor()

    count = 0
    for loc_row in locations:
        address = loc_row[0]
        city = loc_row[1] or ""
        clean_address = address.replace(" in Austin (TX)", "").replace(" Austin (TX)", "")

        print(f"[{count+1}/{len(locations)}] Geocoding: {clean_address} ({city})...", flush=True)

        lat, lng, score = geocode_address(clean_address, city)
        
        if lat and lng:
            c.execute('INSERT OR REPLACE INTO geo_cache (address, lat, lng, score) VALUES (?, ?, ?, ?)', 
                      (address, lat, lng, score))
            print(f"  -> Success: {lat}, {lng} (Score: {score})", flush=True)
        else:
            # Insert 0,0 to avoid retry storms; can be reprocessed manually later if needed.
            c.execute('INSERT OR REPLACE INTO geo_cache (address, lat, lng, score) VALUES (?, ?, ?, ?)', 
                      (address, 0, 0, 0))
            print("  -> Failed/No Match", flush=True)

        count += 1
        conn.commit()
        time.sleep(sleep_seconds)  # Be polite to Nominatim usage policy.

    conn.close()
    print("Geocoding complete.", flush=True)

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Geocode Intake_Found_Location into geo_cache")
    parser.add_argument("--limit", type=int, default=500, help="Maximum number of new locations to geocode")
    parser.add_argument("--sleep", type=float, default=1.0, help="Sleep seconds between requests")
    args = parser.parse_args()
    run(limit=args.limit, sleep_seconds=args.sleep)
