# HealthGuard Platform

HealthGuard is a local educational web app for exploring three classification problems. Choose a predictor from the dashboard, enter measurements, and inspect the predicted class, model score, and feature importances. Each module uses its own dataset and classifier. A prediction in one module requires no inputs from the others.

**Project owners** · Ayan Imam and Junaid Ahmed

## Run locally

The verified environment is Windows with Python 3.13.7. From the repository root, run the following PowerShell commands.

```powershell
py -3.13 -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements-lock.txt
.\venv\Scripts\python.exe app.py
```

Open [HealthGuard](http://127.0.0.1:8000/) and select a module from the [dashboard](http://127.0.0.1:8000/dashboard). One Flask process serves all three predictors on localhost with debug disabled. The repository includes trained Kidney and Breast Cell models. Heart builds its local model cache on first use. Chart.js and web fonts use external CDNs.

## Architecture

```mermaid
flowchart LR
    Browser["Browser forms and dashboard"] <-->|HTML, assets and JSON| Flask["Flask · app.py"]
    Flask --> Heart["Heart module"]
    Heart --> Cache["Local Heart cache"]
    Heart -->|Train on cache miss| CSV["heart.csv"]
    Flask --> Models["Kidney and Breast Cell models in memory"]
    Artifacts["Versioned model payloads in models/"] --> Models
    Data["CKD CSV and Wisconsin breast-cell dataset"] --> Scripts["Offline training scripts"]
    Scripts --> Artifacts
```

The root [Flask application](app.py) serves the pages and handles inference. The shared [frontend](frontend/) contains the home page, dashboard, Kidney and Breast Cell forms, and their JavaScript. The Heart page reuses the [original module's interface](modules/heart_disease/frontend/). Flask adapts its asset URLs and prediction endpoint so it runs inside the same site.

When a form submits JSON, Flask checks the expected fields, numeric values, and allowed categories. It assembles a one-row pandas DataFrame in training-column order, calls the appropriate scikit-learn model, and returns the result to the browser. Submitted measurements stay in request memory. There is no patient database.

| Route | What it serves |
| --- | --- |
| `GET /`, `GET /dashboard` | Home and module selection |
| `GET /heart`, `GET /kidney`, `GET /cancer` | The three input forms |
| `POST /predict-heart`, `POST /predict-kidney`, `POST /predict-cancer` | Predicted class, disease-class score as a percentage, and feature importances |
| `GET /api/metadata/kidney`, `GET /api/metadata/cancer` | Feature schema, defaults, reference bands, categories where applicable, and evaluation metrics |
| `GET /api/status` | Readiness for all three models and saved metrics for Kidney and Breast Cell |

## How the three models were trained

All three served classifiers use 100-tree random forests and an 80/20 train/test split with random seed 42. The datasets, preprocessing, split strategy, and meaning of the target differ by module.

### 1. Heart disease

The [Heart training code](modules/heart_disease/app.py) reads 1,025 rows from [heart.csv](modules/heart_disease/data/heart.csv). It selects 13 numeric or coded inputs covering age, sex, chest pain, resting blood pressure, cholesterol, fasting blood sugar, resting ECG, maximum heart rate, exercise-induced angina, ST depression and slope, major vessel count, and thalassemia code. The target is `0` for absence and `1` for presence of heart disease.

The module splits the rows into 820 training and 205 test examples without stratification, fits the forest directly on the 13 columns, and scores it on the holdout. It saves the fitted forest and feature importances in `modules/heart_disease/model_cache.pkl`. The first status check or Heart prediction loads the module and reuses a readable cache, or trains one if needed.

The [numbered scripts](modules/heart_disease/src/) also explore the data, fit a logistic regression baseline, evaluate an alternative 200-tree forest with balanced class weights and constrained depth, plot a confusion matrix, and run interactive predictions. The web app uses the 100-tree configuration defined in the module's app.py.

### 2. Chronic kidney disease

The [Kidney trainer](data/train_kidney.py) reads the [UCI CKD data](data/kidney_disease.csv), which contains 400 records and 24 inputs spanning blood pressure, urinalysis, blood tests, and medical history. It treats `?` as missing, maps ten categorical fields to documented numeric codes, and encodes `ckd` as 1 and `notckd` as 0.

A stratified split preserves the class proportions across 320 training and 80 test records. A scikit-learn pipeline learns each column's median from the training rows, fills missing values, and fits the forest. The same pipeline transforms the held-out rows. The saved payload includes the pipeline, feature order, category mappings, training medians, and reference bands from training records labelled No CKD. The web form requires all 24 inputs.

### 3. Breast cell classification

The [Breast Cell trainer](data/train_cancer.py) loads the Wisconsin Diagnostic Breast Cancer dataset through scikit-learn and exports [cancer.csv](data/cancer.csv). Each of the 569 examples has 30 biopsy-derived measurements. Ten cell-nucleus characteristics, including radius, texture, and concavity, each have a mean, standard error, and worst-value summary. The target is **0 for malignant** and **1 for benign**.

The trainer makes a stratified split of 455 training and 114 test examples and fits the forest on all 30 columns. The website asks for the ten mean measurements. At prediction time, Flask fills the other 20 columns with their respective training-set means. The trainer evaluates this exact mapping on the holdout and also scores the same forest using all 30 measured values for comparison. It saves the means and feature order alongside the classifier so the API can reproduce the mapping.

## Evaluation and interpretation

| Prediction path | Holdout accuracy | Correct / tested |
| --- | ---: | ---: |
| Heart | 98.54% | 202 / 205 |
| Kidney | 100.00% | 80 / 80 |
| Breast Cell, 10-input website | 94.74% | 108 / 114 |
| Breast Cell, all 30 measurements | 95.61% | 109 / 114 |

Heart's recorded result comes from a row-level split. Its CSV contains only 302 distinct rows, so identical examples can occur on both sides of that split. The reported accuracy can overstate performance on new cases. [Heart verification](VERIFICATION.md)

On the Kidney holdout, the model correctly classified all 50 CKD and 30 non-CKD examples. On the Breast Cell holdout, the website configuration classified four malignant samples as benign and two benign samples as malignant. These counts describe one fixed split per dataset. Clinical performance would require independent validation. [Kidney metrics](models/kidney_metrics.json) · [Breast Cell metrics](models/cancer_metrics.json)

The API's `probability` field is the forest's uncalibrated score for heart disease, CKD, or malignancy, respectively. Even when the breast-cell prediction is benign, the percentage still refers to malignancy. Feature importances summarize how the fitted forest uses features across its trees. Kidney and Breast Cell reference bands show the 10th–90th percentiles among non-CKD or benign training examples. Use the scores and bands for exploring the datasets only.

## Reproduce training and check the platform

Run the offline trainers from the repository root to regenerate the two model payloads and their JSON metrics. The Breast Cell trainer also rewrites the dataset export. Restart the platform after retraining so it loads the new models. Flask checks the saved scikit-learn version when loading these two payloads. Use trusted local pickle files.

```powershell
.\venv\Scripts\python.exe data\train_kidney.py
.\venv\Scripts\python.exe data\train_cancer.py
```

To reproduce the served Heart model's holdout evaluation independently of its cache, run its 100-tree evaluation script from the module directory. It prints and plots the confusion matrix.

```powershell
Push-Location modules\heart_disease
..\..\venv\Scripts\python.exe src\06_confusion_matrix.py
Pop-Location
```

Run the [regression suite](tests/test_platform.py) from the repository root to check routes, validation, model availability, and agreement between API responses and direct inference.

```powershell
.\venv\Scripts\python.exe -m unittest discover -s tests -v
```

Dataset sources, licenses for the Kidney and Breast Cell data, and CKD cleanup details are recorded in the [data notes](data/README.md).
