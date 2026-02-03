# Pets Go Home: Design & Architecture

## 1. Overview
**Pets Go Home** is an interactive full-stack analytics and adoption platform designed to help users explore Austin Animal Center data, visualize trends, and find adoptable pets using ML-powered recommendations.

## 2. Architecture
The system follows a **Microservices-inspired** architecture:

*   **Frontend (Port 3001):** React (Vite) + Tailwind CSS + Recharts + Leaflet.
    *   *Role:* UI for Data Visualization (Dashboard) and User Interaction (Filters, Tools).
*   **Backend (Port 3000):** Node.js (Express) + SQLite.
    *   *Role:* Data Aggregation API, Proxy to ML Service, Caching.
*   **ML Service (Port 8000):** Python (FastAPI) + Scikit-Learn.
    *   *Role:* Model Inference (Outcome Prediction, Recommender), Data Processing.

### Data Flow
1.  **Ingestion:** `ml_service/process_data.py` reads raw CSVs (`data/`), cleanses them, trains models, and populates `backend/shelter.db`.
2.  **API Layer:** The Frontend requests data from the Backend `/api/stats/global`.
3.  **Inference:**
    *   *Predictor:* Frontend -> Backend `/api/predict` -> ML Service `/predict`.
    *   *Recommender:* Frontend -> Backend `/api/recommend` -> ML Service `/recommend`.

## 3. Key Components

### Frontend
*   **`Dashboard.tsx`**: The command center.
    *   *Map View:* Leaflet map with radial clusters.
    *   *Analytics:* Recharts (Pie, Bar, Area, Radial) for Outcomes, Demographics, Trends, and Intake Sources.
    *   *Gallery:* Grid of adoptable pets.
    *   *Stream:* Tabular view of raw data.
*   **`Predictor.tsx`**: ML tool to estimate outcome probabilities for a given animal profile.
*   **`Recommender.tsx`**: "Find a Pet" tool finding nearest neighbors to user preferences.

### Backend
*   **`index.js`**:
    *   `/api/stats/global`: Aggregates 5 key metrics in parallel (Outcomes, Intakes, Locations, Trends, Sources).
    *   `/api/animals`: Paginated list of animals with filtering.

### Machine Learning
*   **`train_model.py`**: Trains a Random Forest Classifier (`outcome_model.pkl`) and OneHotEncoder (`encoders.pkl`).
*   **`app.py`**: FastAPI server exposing endpoints for prediction and recommendation (using Nearest Neighbors on dummy-encoded data).

## 4. Future Roadmap
1.  **Real Geocoding:** Replace the radial distribution mock with real Lat/Lng using `geocode_locations.py` (Mapbox/Google API).
2.  **Advanced ML:** Upgrade to XGBoost/Gradient Boosting for higher accuracy.
3.  **User Accounts:** Save favorite pets and search history.
4.  **Live Sync:** Cron job to fetch daily updates from Austin Open Data Portal.
