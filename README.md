# HealthGuard Platform

Educational multi-disease machine-learning demo with an independent Heart module, UCI kidney classifier, and Wisconsin breast-cell classifier. Not a medical device or diagnosis.

## Local setup

Use Python 3.13.7 and a dedicated environment; do not reuse the original Heart environment.

```powershell
python -m venv venv
.\venv\Scripts\python -m pip install -r requirements-lock.txt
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
- `frontend/`: home, dashboard, Kidney and Cancer forms
- `modules/heart_disease/`: attributed copy of the existing Heart project
- `data/`: datasets and reproducible training scripts
- `models/`: model artifacts and evaluation metadata
- `tests/`: endpoint and validation regression checks

## Interpretation

Probabilities are uncalibrated forest vote scores, not an individual's disease probability. Model feature importance describes the training model, not a causal patient explanation. Cancer requires biopsy-derived cell measurements; it is not a general cancer screening tool. Its 20 unavailable measurements are filled from training-set means, and evaluation must reflect this same simplification. Dashboard metrics are measured held-out results, not clinical validation. No submitted measurements are saved by the platform.

## Git history

Each file and meaningful implementation stage is committed separately. Heart commits explicitly record an import of pre-existing work. Remote: https://github.com/Ayan-Imam/HealthGuard_Platform.git. No push is performed automatically.

## Verified environment and evaluation

Python 3.13.7 (64-bit Windows). Direct dependencies were resolved with pip --dry-run --only-binary before installation. The full installed graph is pinned in requirements-lock.txt; pip check reports no broken requirements. Matplotlib is included for the copied Heart analysis scripts. Chart.js is pinned to 4.4.3 via CDN; Google Fonts and charts need internet access. Numeric results and tables remain available if Chart.js fails to load.

| Model | Held-out result | Holdout |
| --- | --- | --- |
| Kidney | 100% | 80 records |
| Cancer, simplified 10-input UI | 94.74% | 114 records |
| Cancer, full 30 inputs (comparison only) | 95.61% | 114 records |

These scores are one deterministic split, not cross-validation or external clinical validation. Small datasets can produce optimistic estimates. Models carry their scikit-learn version; retrain after changing it. Only load pickle files you trust.

Run tests: `venv\Scripts\python -m unittest discover -s tests -v`.

The platform binds to localhost with debug disabled. It is a local educational demo, not a production clinical service. The imported Heart app retains its original development-server behavior. No public deployment was requested or performed.

Heart navigation links open `http://localhost:5000/` directly. The legacy `/heart` route redirects there for old bookmarks. Start the Heart app in a second terminal before opening it. There is no intermediate launcher page.
