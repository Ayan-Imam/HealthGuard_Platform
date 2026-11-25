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
