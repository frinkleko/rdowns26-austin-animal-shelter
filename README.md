# Pets Go Home 🐶🏠

> **Real-time Analytics & AI Adoption Platform for Austin Animal Center.**

**Pets Go Home** is a comprehensive full-stack application that visualizes animal shelter data to improve adoption rates. It features an interactive dashboard, geospatial analysis, and ML-powered tools to predict outcomes and recommend pets to potential adopters.

---


## 🚀 Quick Start

### Prerequisites
*   **Node.js** (v18+)
*   **Python** (v3.10+)
*   **npm**

### 1. Setup & Install
Run the provided setup script (or follow manual steps):
```bash
# Backend Setup
cd backend
npm install
node index.js
# (Server runs on http://localhost:3000)

# ML Service Setup (New Terminal)
cd ml_service
python -m venv .venv
# Windows: .venv\Scripts\activate
# Mac/Linux: source .venv/bin/activate
pip install -r requirements.txt
python process_data.py  # Populates DB and trains models
uvicorn app:app --reload --port 8000
# (ML API runs on http://localhost:8000)

# Frontend Setup (New Terminal)
cd frontend
npm install
npm run dev
# (App runs on http://127.0.0.1:3001)
```

## 📊 Features

### 1. Interactive Dashboard
*   **Geospatial Map:** Visualize animal intake locations with clustered hotspots.
*   **Real-time Filters:** Filter by Species, Age, Sex, and Condition.
*   **Analytics Suite:**
    *   *Outcome Distribution:* Pie chart of Adoption vs. Transfer/Other.
    *   *Population Mix:* Bar chart of animal types.
    *   *Adoption Trends:* Time-series area chart of adoptions over time.
    *   *Intake Sources:* Radial chart showing where animals come from (Stray, Surrender, etc.).

### 2. AI Tools
*   **Outcome Predictor:** Estimates the likelihood of Adoption, Transfer, or Euthanasia for a specific animal profile based on historical data.
*   **Pet Matchmaker:** "Find a Pet" recommender system that matches user preferences (Species, Breed) to available animals using Nearest Neighbor algorithms.

### 3. Data Stream
*   Live table view of the latest intakes with status tracking.

## 🛠 Tech Stack
*   **Frontend:** React, TypeScript, Tailwind CSS, Recharts, React-Leaflet.
*   **Backend:** Node.js, Express, SQLite.
*   **ML/Data:** Python, FastAPI, Pandas, Scikit-Learn.

## 📂 Project Structure
*   `frontend/`: React UI application.
*   `backend/`: Express API and Database.
*   `ml_service/`: Python ML models and data processing pipeline.
*   `data/`: Raw CSV datasets (Austin Open Data).

