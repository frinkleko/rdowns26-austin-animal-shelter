# Project TODO List (CSE6242 / CX4242)

## Phase 0: Project Proposal (Due: ASAP)
- [ ] **Literature Survey:**
    - [ ] Find 3+ papers per team member (Peer-reviewed: KDD, CHI, etc.).
    - [ ] Summarize: Main idea, utility, and shortcomings for each.
- [ ] **Heilmeier Questions:** Draft answers for the 9 key questions.
- [ ] **Data Validation:**
    - [ ] *Risk Check:* Current data is ~25MB (Guidance prefers >100MB).
    - [ ] Action: Consider augmenting with Austin Weather data or Census data to increase complexity/size.
- [ ] **Document Creation:**
    - [ ] Create `teamXXXproposal.pdf` (2 pages, 11pt font).
    - [ ] Create `teamXXXslides.pdf` & Record 2-min video.

## Phase 1: Setup & Data Ingestion (Python)
- [ ] Initialize project structure (frontend, backend, ml_service folders).
- [ ] **Data Cleaning Script (`ml_service/process_data.py`):**
    - [ ] Load Intakes and Outcomes CSVs.
    - [ ] **Augmentation:** Merge with external datasets (Weather/Demographics) if possible.
    - [ ] Clean dates, normalize breeds/colors.
    - [ ] Handle missing values.
    - [ ] Export to `backend/shelter.db` (SQLite) for App.
    - [ ] Export to `ml_service/processed_data.csv` for Model Training.

## Phase 2: ML Model & Experiments (The "Analysis" Core)
*Guidance Requirement: "Non-trivial analysis" & "Comparison to other methods"*
- [ ] **Feature Engineering:** One-hot encoding, feature scaling, time-series features.
- [ ] **Outcome Predictor (Experimentation):**
    - [ ] Train Baseline Model (e.g., Logistic Regression).
    - [ ] Train Advanced Model (e.g., XGBoost/Random Forest).
    - [ ] **Evaluate:** Compare Accuracy, F1-Score, AUC. (Save plots for Reports).
- [ ] **Recommender System:**
    - [ ] Implement Content-Based Filtering (Cosine Similarity).
    - [ ] (Optional) Implement Collaborative Filtering if user data exists.
- [ ] **API Implementation (`ml_service/app.py`):**
    - [ ] `/predict`: Endpoint for outcome prediction.
    - [ ] `/recommend`: Endpoint for pet matching.

## Phase 3: Midpoint Deliverable (Progress Report)
- [ ] **Application Status:**
    - [ ] Backend API running with basic endpoints.
    - [ ] Frontend showing basic visualizations (Static charts ok).
- [ ] **Report Drafting (`teamXXXprogress.pdf`):**
    - [ ] Finalize "Introduction" and "Literature Survey".
    - [ ] Draft "Proposed Method" (Algorithms & UI Design).
    - [ ] Describe "Experiments" design (how you *will* evaluate).
    - [ ] Update Gantt chart/Effort matrix.

## Phase 4: Full Stack Implementation
- [ ] **Backend API (Node.js/Express):**
    - [ ] `GET /api/animals`: Pagination + Filtering.
    - [ ] `GET /api/stats`: Aggregations for dashboard.
- [ ] **Frontend Dashboard (React):**
    - [ ] **Interactive Viz:** D3.js or Recharts for "Global Analysis" (Map + Filters).
    - [ ] **Prediction UI:** Form to input animal data -> show ML probability.
    - [ ] **Recommender UI:** User preferences form -> matched list.

## Phase 5: Final Polish & Submission
- [ ] **Evaluation & Results:**
    - [ ] Run final experiments on ML models.
    - [ ] Generate confusion matrices/charts for the report.
- [ ] **Final Report (`DOC/teamXXXreport.pdf`):**
    - [ ] Complete "Evaluation" section (Results + Comparison).
    - [ ] Complete "Conclusion".
- [ ] **Poster (`DOC/teamXXXposter.pdf`):** 30x40 inch portrait.
- [ ] **Submission Packaging (`teamXXXfinal.zip`):**
    - [ ] `README.txt`: Description, Install, Execution, Demo Video URL.
    - [ ] `DOC/`: Contains Report and Poster.
    - [ ] `CODE/`: Cleaned source code (Frontend, Backend, ML).
