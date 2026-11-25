import pandas as pd

df = pd.read_csv("data/heart.csv")

print("DATASET INFO")
print(df.info())

print("\nMISSING VALUES")
print(df.isnull().sum())

print("\nBASIC STATISTICS")
print(df.describe())
