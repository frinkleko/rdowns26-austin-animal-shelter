import pandas as pd
import sqlite3
import os

# Define paths
DATA_DIR = "../data"
INTAKES_PATH = os.path.join(DATA_DIR, "Austin_Animal_Center_Intakes.csv")
OUTCOMES_PATH = os.path.join(DATA_DIR, "Austin_Animal_Center_Outcomes.csv")
DB_PATH = "../backend/shelter.db"
PROCESSED_DATA_PATH = "processed_data.csv"

def load_and_clean_data():
    print("Loading data...")
    intakes = pd.read_csv(INTAKES_PATH)
    outcomes = pd.read_csv(OUTCOMES_PATH)

    # Rename columns to avoid collision during merge
    intakes.columns = [f"Intake_{c.replace(' ', '_')}" if c != "Animal ID" else "Animal_ID" for c in intakes.columns]
    outcomes.columns = [f"Outcome_{c.replace(' ', '_')}" if c != "Animal ID" else "Animal_ID" for c in outcomes.columns]

    # Drop duplicates to keep it simple for the prototype (keeping latest entry per animal)
    # In a real scenario, we would match specific intake events to outcome events
    intakes = intakes.drop_duplicates(subset=['Animal_ID'], keep='last')
    outcomes = outcomes.drop_duplicates(subset=['Animal_ID'], keep='last')

    print("Merging data...")
    # Merge on Animal ID
    merged = pd.merge(intakes, outcomes, on="Animal_ID", how="inner")

    # Filter for the 4 main outcome types for our model
    # Mappings:
    # Adoption -> Adoption
    # Euthanasia -> Euthanasia
    # Return to Owner -> Return to Owner
    # Transfer -> Transfer
    # Others -> Other
    
    def map_outcome(outcome):
        if pd.isna(outcome):
            return "Unknown"
        if "Adoption" in outcome:
            return "Adoption"
        elif "Euthanasia" in outcome:
            return "Euthanasia"
        elif "Return to Owner" in outcome:
            return "Return to Owner"
        elif "Transfer" in outcome:
            return "Transfer"
        else:
            return "Other"

    merged['Target_Outcome'] = merged['Outcome_Outcome_Type'].apply(map_outcome)
    
    # Basic Feature Engineering for the Database/Viz
    # Extract State/Zip from Location (Mocking 'State' as TX mostly, but Zip is useful)
    # "1109 Shady Ln in Austin (TX)" -> Extract "Austin" and "TX"
    
    return merged

def save_to_sqlite(df):
    print(f"Saving {len(df)} records to SQLite...")
    conn = sqlite3.connect(DB_PATH)
    df.to_sql("animals", conn, if_exists="replace", index=False)
    conn.close()
    print("Saved to DB successfully.")

def save_for_ml(df):
    print("Saving data for ML...")
    # Select relevant columns for training
    features = [
        'Animal_ID', 'Intake_Animal_Type', 'Intake_Age_upon_Intake', 
        'Intake_Sex_upon_Intake', 'Intake_Breed', 'Intake_Color',
        'Intake_Intake_Condition', 'Target_Outcome'
    ]
    df[features].to_csv(PROCESSED_DATA_PATH, index=False)
    print(f"Saved processed data to {PROCESSED_DATA_PATH}")

if __name__ == "__main__":
    df = load_and_clean_data()
    save_to_sqlite(df)
    save_for_ml(df)
