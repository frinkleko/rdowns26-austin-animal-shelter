# Austin Animal Shelter Analytics & Adoption Platform - Design Document

## 1. Overview
**Project Type:** CSE6242 Data & Visual Analytics Project
**Goal:** Provide a comprehensive and interactive platform for analyzing Austin Animal Shelter data and assisting potential adopters.
**Core Components:**
1.  **Interactive Visualization:** Global analysis dashboard.
2.  **Machine Learning:** Outcome prediction & "Tinder for Pets" recommendation.
3.  **Big Data Consideration:** Augmenting shelter data with Weather/Census data to reveal deeper insights.

## 2. Architecture
The system follows a microservices-inspired architecture with a clear separation of concerns, utilizing multiple languages as requested.

### 2.1. Frontend (Client)
*   **Language:** TypeScript
*   **Framework:** React (Vite)
*   **Libraries:** D3.js (custom viz), Recharts (standard charts), React-Leaflet (maps).
*   **Responsibility:**
    *   **Dashboard:** Interactive global analysis (Adoption rates, Intake trends, Location heatmaps).
    *   **Explorer:** Searchable/Filterable list of animals (drag/scroll interface).
    *   **Predictor:** Form to input animal details and get a predicted outcome (ML powered).
    *   **Recommender:** Feature-based search to find matches.

### 2.2. Backend API (Server)
*   **Language:** TypeScript (Node.js)
*   **Framework:** Express.js
*   **Database:** SQLite (for app data), potentially DuckDB if analytics scale up.
*   **Responsibility:**
    *   REST API for frontend data fetching.
    *   Data aggregation and filtering logic.
    *   Proxy requests to the ML Service.

### 2.3. ML Service (Analytics Engine)
*   **Language:** Python
*   **Framework:** FastAPI
*   **Libraries:** Pandas, Scikit-learn, XGBoost.
*   **Responsibility:**
    *   **Outcome Prediction Model:** Predicts `Outcome Type` (Adoption, Transfer, etc.).
    *   **Recommendation Engine:** Calculates similarity scores (Cosine Similarity/KNN).
    *   **Data Processing:** ETL pipeline to clean and merge CSVs.

## 3. Experimental Design (For Final Report)
To satisfy the "Non-trivial analysis" requirement, we will conduct the following experiments:
1.  **Model Comparison:** Compare Random Forest vs. XGBoost vs. Logistic Regression for outcome prediction.
    *   *Metric:* Accuracy, F1-Score, AUC-ROC.
2.  **Feature Importance:** Analyze which features (Age, Breed, Color, Intake Type) most influence the outcome.
3.  **Recommendation Quality:** Evaluate the recommender using a "hit rate" on historical successful adoptions (simulated).

## 4. Data Flow
1.  **Ingestion:** Python scripts read CSVs -> Merge with Weather/Census Data -> Clean -> Save to SQLite `shelter.db`.
2.  **User Action:** User filters map on Frontend -> Request to Node.js Backend -> Query SQLite -> Return JSON.
3.  **Prediction:** User enters pet info -> Node.js Backend -> Proxy to Python ML Service -> Model Inference -> Return Prediction.

## 5. Directory Structure (Submission Ready)
```
/
├── data/                   # Original CSVs
├── DOC/                    # Reports & Posters (For Submission)
│   ├── teamXXXreport.pdf
│   └── teamXXXposter.pdf
├── CODE/                   # Source Code (For Submission)
│   ├── backend/
│   ├── frontend/
│   └── ml_service/
├── README.txt              # User Guide (For Submission)
└── design_docs.md
```
