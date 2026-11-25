import pandas as pd
from sklearn.model_selection import train_test_split

# Load dataset
df = pd.read_csv("data/heart.csv")

# Separate features (X) and target (y)
X = df.drop("target", axis=1)   # all columns except target
y = df["target"]                # only target column

print("Features (X) shape:", X.shape)
print("Target (y) shape:", y.shape)

# Split data into training and testing
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.2,
    random_state=42
)

print("\nTraining data shape:", X_train.shape)
print("Testing data shape:", X_test.shape)
