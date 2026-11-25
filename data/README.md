# Dataset provenance

Kidney: UCI Chronic Kidney Disease, donated 2015, 400 records and 24 inputs. Source: https://archive.ics.uci.edu/dataset/336/chronic+kidney+disease (CC BY 4.0). Original ARFF downloaded from the official archive; whitespace cleaned, missing values preserved as ?. No synthetic records.

Cancer: Wisconsin Diagnostic Breast Cancer via sklearn.datasets.load_breast_cancer, 569 samples and 30 morphology measurements. Source: https://archive.ics.uci.edu/dataset/17/breast+cancer+wisconsin+diagnostic (CC BY 4.0). 0 malignant, 1 benign.

Training uses a stratified 80/20 split, random_state=42. Imputation and reference summaries are fitted only on training data. Reference bands are the 10thâ€“90th percentiles of non-disease training examples, NOT clinical normal ranges. Held-out scores are educational benchmarks.

Source normalization: removed trailing empty delimiters and the extra empty delimiter in the record beginning `75,70,1.020`. Original row count remains 400.
