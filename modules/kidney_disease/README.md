# Kidney module

Training: `venv\Scripts\python data\train_kidney.py`. UI: `http://127.0.0.1:8000/kidney`. API: `POST /predict-kidney`. Submit the fields listed by `GET /api/metadata/kidney`. All form measurements are required; invalid or missing inputs return JSON errors.

See data/README.md for provenance and models/kidney_metrics.json for measured held-out performance. The score is an uncalibrated disease-class forest vote percentage. Dataset reference bands and global feature weights are exploratory, not clinical advice.
