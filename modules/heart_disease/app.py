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
