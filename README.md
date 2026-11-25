# HealthGuard Platform

Educational multi-disease machine-learning demo with an independent Heart module, UCI kidney classifier, and Wisconsin breast-cell classifier. Not a medical device or diagnosis.

## Local setup

Use Python 3.13.7 and a dedicated environment; do not reuse the original Heart environment.

```powershell
python -m venv venv
.\venv\Scripts\python -m pip install -r requirements.txt
.\venv\Scripts\python data\train_kidney.py
.\venv\Scripts\python data\train_cancer.py
.\venv\Scripts\python app.py
# Separate terminal:
.\venv\Scripts\python modules\heart_disease\app.py
```

Platform: http://127.0.0.1:8000. Heart: http://127.0.0.1:5000.
The original Heart_Disease_Classification folder remains untouched.

## Structure

- `app.py`: local Flask backend and prediction API
- `frontend/`: home, dashboard, Heart launcher, Kidney and Cancer forms
- `modules/heart_disease/`: attributed copy of the existing Heart project
- `data/`: datasets and reproducible training scripts
- `models/`: model artifacts and evaluation metadata
- `tests/`: endpoint and validation regression checks

## Interpretation

Probabilities are uncalibrated forest vote scores, not an individual's disease probability. Model feature importance describes the training model, not a causal patient explanation. Cancer requires biopsy-derived cell measurements; it is not a general cancer screening tool. Its 20 unavailable measurements are filled from training-set means, and evaluation must reflect this same simplification. Dashboard metrics are measured held-out results, not clinical validation. No submitted measurements are saved by the platform.

## Git history

Each file and meaningful implementation stage is committed separately. Heart commits explicitly record an import of pre-existing work. Remote: https://github.com/Ayan-Imam/HealthGuard_Platform.git. No push is performed automatically.
