import pandas as pd
import joblib
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
import os

PROCESSED_DATA_PATH = "processed_data.csv"
MODEL_PATH = "models/outcome_model.pkl"
ENCODERS_PATH = "models/encoders.pkl"

def train():
    if not os.path.exists("models"):
        os.makedirs("models")

    print("Loading data...")
    if not os.path.exists(PROCESSED_DATA_PATH):
        print("Processed data not found. Run process_data.py first.")
        return

    df = pd.read_csv(PROCESSED_DATA_PATH)
    
    # Simple preprocessing
    # Encode categorical variables
    encoders = {}
    categorical_cols = ['Intake_Animal_Type', 'Intake_Sex_upon_Intake', 'Intake_Breed', 'Intake_Color', 'Intake_Intake_Condition']
    
    for col in categorical_cols:
        le = LabelEncoder()
        df[col] = df[col].astype(str)
        df[col] = le.fit_transform(df[col])
        encoders[col] = le
    
    # Encode Target
    target_le = LabelEncoder()
    y = target_le.fit_transform(df['Target_Outcome'])
    encoders['Target_Outcome'] = target_le
    
    X = df[categorical_cols] # Using only categorical features for this simple prototype
    
    print("Training model...")
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
    
    clf = RandomForestClassifier(n_estimators=10, max_depth=5, random_state=42)
    clf.fit(X_train, y_train)
    
    print(f"Model Score: {clf.score(X_test, y_test)}")
    
    # Save artifacts
    joblib.dump(clf, MODEL_PATH)
    joblib.dump(encoders, ENCODERS_PATH)
    print("Model and encoders saved.")

if __name__ == "__main__":
    train()
