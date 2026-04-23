# ML Service
This directory contains the Python FastAPI service and data processing scripts.

## Setup
1. `pip install -r requirements.txt`
2. `uvicorn app:app --reload`

## Reproduce E1/E2 Experiments
1. `python process_data.py`
2. `python evaluate_experiments.py`

Outputs:
- `reports/e1_e2_results.csv`
- `reports/e1_e2_results_table.tex`
