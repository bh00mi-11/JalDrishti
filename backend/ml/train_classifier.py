import numpy as np
import joblib
from pathlib import Path
from sklearn.ensemble import RandomForestClassifier

def label_sample(tds: float, ph: float, turbidity: float) -> str:
    # IS 10500 / WHO Guidelines:
    # TDS: Acceptable < 500, Permissible 500-1000, Unsafe > 1000
    # Turbidity: Acceptable < 1 NTU (often 5 in rural limits), Permissible 5-10, Unsafe > 10
    # pH: Acceptable 6.5 - 8.5, Unsafe < 6.5 or > 8.5
    
    if tds > 1000 or ph < 6.5 or ph > 8.5 or turbidity > 10:
        return "UNSAFE"
    elif tds > 500 or turbidity > 5 or ph < 6.8 or ph > 8.2:
        return "CAUTION"
    else:
        return "SAFE"

def main():
    np.random.seed(42)
    n_samples = 3000

    # Generate synthetic range of TDS, pH, and Turbidity
    tds = np.random.uniform(50, 1600, n_samples)
    ph = np.random.uniform(4.0, 10.5, n_samples)
    turbidity = np.random.uniform(0.1, 25.0, n_samples)

    X = np.column_stack([tds, ph, turbidity])
    y = np.array([label_sample(t, p, tu) for t, p, tu in X])

    clf = RandomForestClassifier(n_estimators=100, random_state=42)
    clf.fit(X, y)

    output_dir = Path(__file__).resolve().parent
    output_dir.mkdir(parents=True, exist_ok=True)
    model_path = output_dir / "clf.joblib"
    joblib.dump(clf, model_path)
    print(f"Classifier trained successfully on {n_samples} samples and saved to {model_path}")

if __name__ == "__main__":
    main()
