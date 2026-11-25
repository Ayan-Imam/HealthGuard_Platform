import pandas as pd
import matplotlib.pyplot as plt
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier

# Load dataset
df = pd.read_csv("data/heart.csv")

# Separate features and target
X = df.drop("target", axis=1)
y = df["target"]

# Train-test split
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# Train Random Forest
model = RandomForestClassifier(n_estimators=100, random_state=42)
model.fit(X_train, y_train)

print("\n--- HEART DISEASE EXPLAINABLE PREDICTION SYSTEM ---\n")

# ---------- USER INPUT ----------
age = int(input("Enter age: "))
sex = int(input("Enter sex (1 = Male, 0 = Female): "))
cp = int(input("Enter chest pain type (0–3): "))
trestbps = int(input("Enter resting blood pressure: "))
chol = int(input("Enter cholesterol level: "))
fbs = int(input("Enter fasting blood sugar (1 = High, 0 = Normal): "))
restecg = int(input("Enter resting ECG result (0–2): "))
thalach = int(input("Enter maximum heart rate achieved: "))
exang = int(input("Enter exercise induced angina (1 = Yes, 0 = No): "))
oldpeak = float(input("Enter oldpeak value: "))
slope = int(input("Enter slope (0–2): "))
ca = int(input("Enter number of major vessels (0–4): "))
thal = int(input("Enter thal value (0–3): "))

new_patient = pd.DataFrame([[
    age, sex, cp, trestbps, chol, fbs, restecg,
    thalach, exang, oldpeak, slope, ca, thal
]], columns=X.columns)

# ---------- PREDICTION ----------
risk = model.predict_proba(new_patient)[0][1] * 100
print(f"\nEstimated Heart Disease Risk: {risk:.2f}%")

# ---------- HEALTH GUIDANCE REPORT ----------
print("\n--- MODEL-BASED HEALTH GUIDANCE REPORT ---")

stats = df.describe()

def check_range(feature, value):
    mean = stats.loc["mean", feature]
    q3 = stats.loc["75%", feature]

    if value <= mean:
        return "Within healthy range (Good)"
    elif value <= q3:
        return "Slightly elevated (Monitor)"
    else:
        return "High risk region (Attention needed)"

for feature in ["age", "trestbps", "chol", "thalach", "oldpeak", "ca"]:
    print(f"{feature.capitalize():12}: {check_range(feature, new_patient[feature].iloc[0])}")

# ---------- FEATURE IMPORTANCE ----------
importances = model.feature_importances_
importance_df = pd.DataFrame({
    "Feature": X.columns,
    "Importance": importances
}).sort_values(by="Importance", ascending=False)

print("\n--- MOST IMPORTANT RISK FACTORS (MODEL VIEW) ---")
print(importance_df.head(5))

# ---------- GRAPH ----------
plt.figure()
plt.barh(importance_df["Feature"][:7][::-1],
         importance_df["Importance"][:7][::-1])
plt.title("Top Features Influencing Heart Disease Prediction")
plt.xlabel("Importance Score")
plt.show()
