import sqlite3
import requests
import time
import os

DB_PATH = "../backend/shelter.db"
API_URL = "https://geo.austintexas.gov/arcgis/rest/services/Geocode/COA_Composite_Locator/GeocodeServer/findAddressCandidates"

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
    # Get most frequent locations that aren't already geocoded
    c.execute(f'''
        SELECT Intake_Found_Location, COUNT(*) as cnt
        FROM animals
        WHERE Intake_Found_Location NOT IN (SELECT address FROM geo_cache)
        GROUP BY Intake_Found_Location
        ORDER BY cnt DESC
        LIMIT {limit}
    ''')
    rows = c.fetchall()
    conn.close()
    return rows

def geocode_address(address):
    # The API expects just 'Street' if it's within Austin, but we pass SingleLine for flexibility
    params = {
        'SingleLine': address,
        'City': 'Austin',
        'State': 'TX',
        'outSR': 4326, # Output in WGS84 (Lat/Lng)
        'maxLocations': 1,
        'f': 'json'
    }
    try:
        response = requests.get(API_URL, params=params, timeout=10)
        data = response.json()
        
        if data.get('candidates') and len(data['candidates']) > 0:
            candidate = data['candidates'][0]
            loc = candidate['location']
            score = candidate['score']
            return loc['y'], loc['x'], score
        else:
            return None, None, 0
    except Exception as e:
        print(f"Error geocoding {address}: {e}")
        return None, None, 0

def run():
    init_db()
    locations = get_top_locations(300) # Start with top 300 for speed
    print(f"Found {len(locations)} locations to geocode...")

    conn = get_db_connection()
    c = conn.cursor()

    count = 0
    for loc_row in locations:
        address = loc_row[0]
        # Clean address slightly (remove 'in Austin (TX)') for better matching if needed, 
        # but the API is usually smart. Let's try raw first, or strip the state suffix.
        clean_address = address.replace(" in Austin (TX)", "").replace(" Austin (TX)", "")
        
        print(f"[{count+1}/{len(locations)}] Geocoding: {clean_address}...")
        
        lat, lng, score = geocode_address(clean_address)
        
        if lat and lng:
            c.execute('INSERT OR REPLACE INTO geo_cache (address, lat, lng, score) VALUES (?, ?, ?, ?)', 
                      (address, lat, lng, score))
            print(f"  -> Success: {lat}, {lng} (Score: {score})")
        else:
            # Insert dummy 0,0 so we don't retry failed ones immediately
            c.execute('INSERT OR REPLACE INTO geo_cache (address, lat, lng, score) VALUES (?, ?, ?, ?)', 
                      (address, 0, 0, 0))
            print("  -> Failed/No Match")

        count += 1
        conn.commit()
        time.sleep(0.2) # Be polite to the API

    conn.close()
    print("Geocoding complete.")

if __name__ == "__main__":
    run()
