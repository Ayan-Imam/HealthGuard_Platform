"""Evaluate the same 10-input/30-feature mapping used by the UI."""
from pathlib import Path
import json, pickle
import pandas as pd
import sklearn
from sklearn.datasets import load_breast_cancer
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, confusion_matrix
ROOT = Path(__file__).resolve().parents[1]
def load_data():
    dataset = load_breast_cancer(as_frame=True)
    frame = dataset.frame
    frame.to_csv(ROOT/'data/cancer.csv',index=False)
    return dataset.data, dataset.target
