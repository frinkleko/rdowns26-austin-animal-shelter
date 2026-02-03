# Austin Animal Shelter Analytics & Adoption Platform - Design Document

## 1. Overview
This project aims to provide a comprehensive and interactive platform for analyzing Austin Animal Shelter data and assisting potential adopters. It combines interactive data visualization, machine learning-based outcome prediction, and a personalized pet recommendation system.

## 2. Architecture
The system follows a microservices-inspired architecture with a clear separation of concerns, utilizing multiple languages as requested.

### 2.1. Frontend (Client)
*   **Language:** TypeScript
*   **Framework:** React (Vite)
*   **Styling:** Tailwind CSS (for modern, responsive design) + Shadcn/UI (optional, for components).
*   **Visualization:** Recharts (charts), React-Leaflet (maps).
*   **Responsibility:**
    *   **Dashboard:** Interactive global analysis (Adoption rates, Intake trends, Location heatmaps).
    *   **Explorer:** Searchable/Filterable list of animals (drag/scroll interface).
    *   **Predictor:** Form to input animal details and get a predicted outcome (ML powered).
    *   **Recommender:** "Tinder for Pets" or Feature-based search to find matches.

### 2.2. Backend API (Server)
*   **Language:** TypeScript (Node.js)
*   **Framework:** Express.js
*   **Database:** SQLite (lightweight, efficient for this dataset size).
*   **Responsibility:**
    *   REST API for frontend data fetching.
    *   Data aggregation and filtering logic.
    *   Proxy requests to the ML Service.

### 2.3. ML Service (Analytics Engine)
*   **Language:** Python
*   **Framework:** FastAPI
*   **Libraries:** Pandas, Scikit-learn, Joblib.
*   **Responsibility:**
    *   **Outcome Prediction Model:** Predicts `Outcome Type` (Adoption, Transfer, etc.) based on age, breed, color, intake type, etc.
    *   **Recommendation Engine:** Calculates similarity scores between user preferences and available pets.
    *   **Data Processing:** One-time script to clean and ingest CSV data into SQLite.

## 3. Data Flow
1.  **Ingestion:** Python scripts read CSVs -> Clean/Process -> Save to SQLite `shelter.db` & Train ML Models -> Save `.pkl` models.
2.  **User Action:** User filters map on Frontend -> Request to Node.js Backend -> Query SQLite -> Return JSON.
3.  **Prediction:** User enters pet info -> Node.js Backend -> Proxy to Python ML Service -> Model Inference -> Return Prediction.

## 4. Key Features

### Feature 1: Interactive Data Analysis (Global)
*   **Visuals:** Pie charts (Outcome distribution), Bar charts (Intake vs Outcome by month), Map (Intake locations).
*   **Interactivity:** Filter by Date Range, Animal Type (Dog/Cat), Breed.

### Feature 2: Outcome Prediction (ML)
*   **Input:** Animal Type, Age, Sex, Breed, Intake Condition.
*   **Output:** Probability of Adoption vs. Transfer vs. Euthanasia.
*   **Value:** Helps shelter staff prioritize resources for "at-risk" animals.

### Feature 3: Smart Adoption Recommender
*   **Input:** User preferences (Size, Age, Activity Level - derived from breed, Color).
*   **Logic:** Content-based filtering or simple weighted scoring.
*   **Output:** Ranked list of available pets.

## 5. Directory Structure
```
/
├── data/                   # Original CSVs
├── backend/                # Node.js API
│   ├── src/
│   ├── package.json
│   └── shelter.db          # Generated SQLite DB
├── frontend/               # React App
│   ├── src/
│   └── package.json
├── ml_service/             # Python ML API
│   ├── models/             # Saved .pkl models
│   ├── app.py              # FastAPI app
│   └── train_model.py      # Training scripts
└── README.md
```
