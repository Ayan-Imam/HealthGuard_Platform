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
CACHE_DIR = "/tmp" if os.environ.get("VERCEL") else BASE_DIR
MODEL_PATH   = os.path.join(CACHE_DIR, "model_cache.pkl")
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
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/<path:filename>")
def frontend_static(filename):
    return send_from_directory(FRONTEND_DIR, filename)


@app.route("/predict", methods=["POST"])
def predict():
    try:
        data = request.get_json(force=True)
        if data is None:
            return jsonify({"error": "Invalid JSON body."}), 400

        missing = [f for f in FEATURES if f not in data]
        if missing:
            return jsonify({"error": f"Missing features: {missing}"}), 400

        values   = [float(data[f]) for f in FEATURES]
        input_df = pd.DataFrame([values], columns=FEATURES)

        prediction  = int(MODEL.predict(input_df)[0])
        probability = float(MODEL.predict_proba(input_df)[0][1]) * 100

        return jsonify({
            "prediction":          prediction,
            "probability":         round(probability, 2),
            "feature_importances": FEATURE_IMPORTANCES,
        })

    except ValueError as ve:
        return jsonify({"error": f"Invalid value: {ve}"}), 400
    except Exception as e:
        return jsonify({"error": f"Server error: {e}"}), 500


# -- Entry point --------------------------------------------------------------
if __name__ == "__main__":
    print("\n" + "=" * 60)
    print("  Heart Disease Risk Prediction  |  Flask Backend")
    print("  Open http://127.0.0.1:5000 in your browser")
    print("=" * 60 + "\n")
    app.run(debug=True, port=5000)
