"""Reproducible UCI CKD training; run from any working directory."""
from pathlib import Path
import json, pickle
import numpy as np
import pandas as pd
import sklearn
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.pipeline import make_pipeline
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, confusion_matrix
ROOT = Path(__file__).resolve().parents[1]
FEATURES = "age bp sg al su rbc pc pcc ba bgr bu sc sod pot hemo pcv wc rc htn dm cad appet pe ane".split()
CATEGORIES = {"rbc": ["normal","abnormal"], "pc": ["normal","abnormal"], "pcc": ["notpresent","present"], "ba": ["notpresent","present"], "htn": ["no","yes"], "dm": ["no","yes"], "cad": ["no","yes"], "appet": ["good","poor"], "pe": ["no","yes"], "ane": ["no","yes"]}
def load_data():
    df = pd.read_csv(ROOT / 'data/kidney_disease.csv', na_values='?')
    for name, values in CATEGORIES.items():
        df[name] = df[name].map({value: i for i, value in enumerate(values)})
    X = df[FEATURES].apply(pd.to_numeric, errors='raise')
    y = df.classification.map({'ckd': 1, 'notckd': 0})
    if y.isna().any(): raise ValueError('Unknown CKD class')
    return X, y
def train():
    X, y = load_data()
    train_X, test_X, train_y, test_y = train_test_split(X,y,test_size=.2,stratify=y,random_state=42)
    model = make_pipeline(SimpleImputer(strategy='median'), RandomForestClassifier(n_estimators=100,random_state=42))
    model.fit(train_X,train_y)
    predicted = model.predict(test_X)
    metrics = {'accuracy': float(accuracy_score(test_y,predicted)), 'samples':len(X), 'test_samples':len(test_X), 'confusion_matrix':confusion_matrix(test_y,predicted).tolist(), 'evaluation':'Stratified held-out 20%; training-only median imputation'}
