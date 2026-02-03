# Austin Animal Shelter Analytics - Project Guide

## 1. Project Status & Progress Tracking
This document tracks the development lifecycle in alignment with **CSE6242** course requirements.

### **Phase 0: Proposal (Current Focus)**
- [ ] **Literature Survey:** Need 3 papers/member.
- [ ] **Heilmeier Questions:** Draft pending.
- [ ] **Data Augmentation:** Need to merge external data (Weather/Census) to satisfy "Big Data" requirement.

### **Phase 1: Prototype (Completed)**
- [x] **Data Processing:** Script to merge Intakes/Outcomes & create SQLite DB.
- [x] **ML Service:** Basic Random Forest model for Outcome Prediction.
- [x] **Backend API:** Node.js Express server running.
- [x] **Frontend:** React Dashboard, Predictor, and Recommender UI implemented.

### **Phase 2: Experimentation & Refinement (Next Steps)**
- [ ] **Model Comparison:** Implement XGBoost & Logistic Regression to compare against Random Forest.
- [ ] **Metrics:** Generate ROC Curves and Confusion Matrices for the Final Report.
- [ ] **Advanced Viz:** Add D3.js or Leaflet Heatmaps for "Non-trivial visualization".

---

## 2. How to Run Locally
This system uses a microservices architecture. You need to run **3 separate processes**.

### **Prerequisites**
*   Node.js (v18+)
*   Python (v3.10+)
*   `uv` (Python package manager - optional, but used in setup)

### **Step 1: Start the ML Service (Python)**
This service handles data processing and machine learning predictions.
```powershell
cd ml_service
# Activate virtual environment
.venv\Scripts\activate
# Start the server (runs on port 8000)
uvicorn app:app --reload --port 8000
```
*   **Check:** Open `http://127.0.0.1:8000/` in your browser. You should see `{"message": "ML Service is running"}`.

### **Step 2: Start the Backend API (Node.js)**
This acts as the bridge between the Frontend and the Database/ML Service.
```powershell
cd backend
# Install dependencies (if not done)
npm install
# Start the server (runs on port 3000)
node index.js
```
*   **Check:** Open `http://localhost:3000/api/stats/global`. You should see JSON data.

### **Step 3: Start the Frontend (React)**
The user interface.
```powershell
cd frontend
# Install dependencies (if not done)
npm install
# Start the dev server
npm run dev
```
*   **Check:** Open the link provided in the terminal (usually `http://localhost:5173`).

---

## 3. Deployment Strategy (GitHub Pages?)

### **Can we use GitHub Pages?**
**No, not for the whole project.**
*   **Why?** GitHub Pages is a **Static Site Host**. It can only host the Frontend (HTML/CSS/JS). It **cannot** run the Python Code (ML models) or the Node.js Server (Database connection).

### **Recommended "Free Tier" Deployment Plan**
To share this project with graders or users, we recommend a split deployment:

| Component | Recommended Host | Why? |
| :--- | :--- | :--- |
| **Frontend** | **Vercel** or **Netlify** | Free, zero-config for Vite/React, excellent global CDN. |
| **Backend** | **Render.com** or **Railway** | Supports Node.js & SQLite (stateful) or PostgreSQL. Free tiers available. |
| **ML Service** | **Render.com** | Supports Python/FastAPI. Free tier available. |

### **Deployment Steps (Summary)**
1.  **Push to GitHub:** Ensure all code is committed.
2.  **Deploy Backend (Render):**
    *   Connect GitHub repo to Render.
    *   Create a "Web Service" for `backend`.
    *   Command: `node index.js`.
3.  **Deploy ML Service (Render):**
    *   Create a "Web Service" for `ml_service`.
    *   Command: `uvicorn app:app --host 0.0.0.0 --port 10000`.
4.  **Deploy Frontend (Vercel):**
    *   Connect GitHub repo.
    *   Set Root Directory to `frontend`.
    *   **Crucial:** Update the API URL in the frontend code (`localhost:3000`) to point to your deployed Backend URL.

---

## 4. Troubleshooting
*   **"Model not ready" error:**
    *   Ensure you ran `python process_data.py` and `python train_model.py` inside `ml_service`.
*   **Database error:**
    *   Ensure `shelter.db` exists in the `backend/` directory.
*   **CORS Error:**
    *   If frontend blocks requests, check `backend/index.js` has `app.use(cors())`.
