from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import pandas as pd
import joblib
import sqlite3
import os

app = FastAPI()

MODEL_PATH = "models/outcome_model.pkl"
ENCODERS_PATH = "models/encoders.pkl"
DB_PATH = "../backend/shelter.db"

# Load Model
try:
    model = joblib.load(MODEL_PATH)
    encoders = joblib.load(ENCODERS_PATH)
    print("Model loaded.")
except:
    model = None
    encoders = None
    print("Model not found. Predictions will return dummies.")

class AnimalFeatures(BaseModel):
    animal_type: str
    sex: str
    breed: str
    color: str
    condition: str

class RecommendationRequest(BaseModel):
    preferred_type: str
    preferred_breed: str = None
    
@app.get("/")
def home():
    return {"message": "ML Service is running"}

@app.post("/predict")
def predict_outcome(features: AnimalFeatures):
    if not model:
        return {"prediction": "Model not ready", "probability": {}}

    try:
        # Preprocess input
        input_data = pd.DataFrame([{
            'Intake_Animal_Type': features.animal_type,
            'Intake_Sex_upon_Intake': features.sex,
            'Intake_Breed': features.breed,
            'Intake_Color': features.color,
            'Intake_Intake_Condition': features.condition
        }])
        
        # Encode (handle unknown labels by mapping to a default or erroring - strictly for prototype we use 'transform' safely)
        for col in input_data.columns:
            le = encoders[col]
            # Handle unseen labels by replacing with most common or 0 (Simple hack for ABC version)
            input_data[col] = input_data[col].apply(lambda x: x if x in le.classes_ else le.classes_[0])
            input_data[col] = le.transform(input_data[col])
            
        prediction_idx = model.predict(input_data)[0]
        prediction_label = encoders['Target_Outcome'].inverse_transform([prediction_idx])[0]
        
        probs = model.predict_proba(input_data)[0]
        prob_dict = {label: float(prob) for label, prob in zip(encoders['Target_Outcome'].classes_, probs)}
        
        return {
            "prediction": prediction_label,
            "probabilities": prob_dict
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/recommend")
def recommend_animals(req: RecommendationRequest):
    # Basic recommender: Query SQLite for matching type/breed
    # In a real version, this would use vector similarity
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    query = "SELECT Animal_ID, Intake_Name, Intake_Breed, Intake_Color, Intake_Age_upon_Intake FROM animals WHERE Target_Outcome = 'Adoption' AND Intake_Animal_Type = ?"
    params = [req.preferred_type]
    
    if req.preferred_breed:
        query += " AND Intake_Breed LIKE ?"
        params.append(f"%{req.preferred_breed}%")
        
    query += " LIMIT 10"
    
    cursor.execute(query, params)
    rows = cursor.fetchall()
    conn.close()
    
    results = [
        {
            "id": r[0],
            "name": r[1],
            "breed": r[2],
            "color": r[3],
            "age": r[4]
        }
        for r in rows
    ]
    
    return {"recommendations": results}
