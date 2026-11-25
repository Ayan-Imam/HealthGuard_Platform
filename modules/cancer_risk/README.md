# Cancer module

Training: `venv\Scripts\python data\train_cancer.py`. UI: `http://127.0.0.1:8000/cancer`. API: `POST /predict-cancer`. Submit the fields listed by `GET /api/metadata/cancer`. All form measurements are required; invalid or missing inputs return JSON errors.

See data/README.md for provenance and models/cancer_metrics.json for measured held-out performance. The score is an uncalibrated disease-class forest vote percentage. Dataset reference bands and global feature weights are exploratory, not clinical advice.
