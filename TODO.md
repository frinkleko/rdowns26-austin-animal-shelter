# Project TODO List

## Phase 1: Setup & Data Ingestion (Python)
- [ ] Initialize project structure (frontend, backend, ml_service folders).
- [ ] **Data Cleaning:** Write Python script (`ml_service/process_data.py`) to:
    - [ ] Load Intakes and Outcomes CSVs.
    - [ ] Merge datasets on `Animal ID`.
    - [ ] Clean dates, normalize breeds/colors.
    - [ ] Handle missing values.
    - [ ] Export cleaned data to `backend/shelter.db` (SQLite).

## Phase 2: ML Model Development (Python)
- [ ] **Outcome Predictor:**
    - [ ] Feature Engineering (convert categorical to numeric, handle age calculation).
    - [ ] Train a Classifier (Random Forest or Gradient Boosting) to predict `Outcome Type`.
    - [ ] Save model to `ml_service/models/outcome_model.pkl`.
- [ ] **Recommender:**
    - [ ] Define feature vectors for animals.
    - [ ] Implement a function to find nearest neighbors based on user input vector.
- [ ] **API:**
    - [ ] Create FastAPI app in `ml_service/app.py`.
    - [ ] Endpoint `/predict`: Load model and return prediction.
    - [ ] Endpoint `/recommend`: Return sorted list of Animal IDs.

## Phase 3: Backend API (Node.js/TypeScript)
- [ ] Initialize Express project.
- [ ] Setup SQLite connection (`better-sqlite3` or `sqlite3`).
- [ ] **Endpoints:**
    - [ ] `GET /api/animals`: Support pagination, filtering (species, breed, age).
    - [ ] `GET /api/stats/global`: Return aggregated stats for charts.
    - [ ] `GET /api/stats/locations`: Return geo-coordinates for map.
    - [ ] `POST /api/predict`: Proxy to Python ML service.

## Phase 4: Frontend Dashboard (React/TypeScript)
- [ ] Initialize Vite project.
- [ ] **Components:**
    - [ ] `Layout`: Sidebar navigation.
    - [ ] `Dashboard`: Grid of charts (Recharts) and Map (Leaflet).
    - [ ] `AnimalList`: Infinite scroll or paginated grid of pet cards.
    - [ ] `PredictionTool`: Form for user input + result display.
- [ ] **Styling:** Setup Tailwind CSS.

## Phase 5: Integration & Polish
- [ ] Connect Frontend to Backend API.
- [ ] Test end-to-end flow.
- [ ] Polish UI (colors, fonts, responsive layout).
