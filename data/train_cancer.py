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
def train():
    X,y = load_data()
    train_X,test_X,train_y,test_y = train_test_split(X,y,test_size=.2,stratify=y,random_state=42)
    means = train_X.mean()
    model = RandomForestClassifier(n_estimators=100,random_state=42)
    model.fit(train_X,train_y)
    mapped = test_X.copy()
    mapped.iloc[:,10:] = means.iloc[10:].to_numpy()
    predicted = model.predict(mapped)
    metrics = {'accuracy':float(accuracy_score(test_y,predicted)), 'full_feature_accuracy':float(model.score(test_X,test_y)), 'samples':len(X), 'test_samples':len(test_X), 'confusion_matrix':confusion_matrix(test_y,predicted).tolist(), 'evaluation':'Held-out 20%; 10 measured inputs, 20 training-mean-filled features'}
    reference = train_X[train_y == 1]
    bands = {f:[float(reference[f].quantile(.1)),float(reference[f].quantile(.9))] for f in X.columns[:10]}
    payload = {'model':model,'features':list(X.columns),'input_features':list(X.columns[:10]),'means':means.to_dict(),'defaults':train_X.iloc[:,:10].median().to_dict(),'reference':bands,'metrics':metrics,'sklearn_version':sklearn.__version__}
    (ROOT/'models').mkdir(exist_ok=True)
    with (ROOT/'models/cancer_model.pkl').open('wb') as stream: pickle.dump(payload,stream)
    (ROOT/'models/cancer_metrics.json').write_text(json.dumps(metrics,indent=2))
    print(json.dumps(metrics,indent=2))
if __name__ == '__main__': train()

