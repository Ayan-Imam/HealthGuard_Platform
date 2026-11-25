r"""
app.py  -  Heart Disease Risk Prediction  |  Flask Backend
===========================================================
Trains a RandomForestClassifier on data/heart.csv at startup,
then serves the frontend and a /predict REST endpoint.

Run from project root:
    venv\Scripts\activate
    python app.py
"""

import os
import pickle
import pandas as pd
from flask import Flask, request, jsonify, send_from_directory
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split

# -- Paths --------------------------------------------------------------------
BASE_DIR     = os.path.dirname(os.path.abspath(__file__))
DATA_PATH    = os.path.join(BASE_DIR, "data", "heart.csv")
MODEL_PATH   = os.path.join(BASE_DIR, "model_cache.pkl")
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")

# -- Feature order (must match training) -------------------------------------
FEATURES = [
    "age", "sex", "cp", "trestbps", "chol",
    "fbs", "restecg", "thalach", "exang",
    "oldpeak", "slope", "ca", "thal"
]

# -- Flask app ----------------------------------------------------------------
app = Flask(__name__, static_folder=FRONTEND_DIR)


# -- Model training / loading -------------------------------------------------
def train_model():
    """Train RandomForest and return (model, feature_importances_dict)."""
    print("[INFO] Loading dataset ...")
    df = pd.read_csv(DATA_PATH)

    X = df[FEATURES]
    y = df["target"]

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42
    )

    print("[INFO] Training RandomForestClassifier ...")
    model = RandomForestClassifier(n_estimators=100, random_state=42)
    model.fit(X_train, y_train)

    accuracy = model.score(X_test, y_test)
    print(f"[INFO] Model accuracy on test set: {accuracy * 100:.2f}%")

    importance_dict = dict(zip(FEATURES, model.feature_importances_.tolist()))
    return model, importance_dict


def load_or_train():
    """Return cached model if available, otherwise train and cache."""
    if os.path.exists(MODEL_PATH):
        try:
            with open(MODEL_PATH, "rb") as f:
                payload = pickle.load(f)
            print("[INFO] Loaded cached model from model_cache.pkl")
            return payload["model"], payload["importances"]
        except Exception as e:
            print(f"[WARN] Cache load failed ({e}), retraining ...")

    model, importances = train_model()

    with open(MODEL_PATH, "wb") as f:
        pickle.dump({"model": model, "importances": importances}, f)
    print("[INFO] Model saved to model_cache.pkl")

    return model, importances


# Train once at startup
MODEL, FEATURE_IMPORTANCES = load_or_train()


# -- Routes -------------------------------------------------------------------

@app.route("/")
def index():
