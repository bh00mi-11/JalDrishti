import asyncio
import sys
import time
from pathlib import Path
import cv2
import joblib
import numpy as np
import pandas as pd
import shap

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "backend"))

from ml.federated_sim import run_federated_clustering
from routes.vision import analyze_visual


def run_shap_evaluation(out_dir: Path):
    model = joblib.load(REPO_ROOT / "backend" / "ml" / "clf.joblib")
    explainer = shap.TreeExplainer(model)
    classes = list(model.classes_)
    features = ["tds", "ph", "turbidity"]

    # Held-out synthetic cases (all pH values are synthetic)
    cases = [
        {"case_id": "SHAP_01_Normal", "tds": 300.0, "ph": 7.2, "turbidity": 1.2},
        {"case_id": "SHAP_02_Elevated_Turbidity", "tds": 320.0, "ph": 7.2, "turbidity": 14.5},
        {"case_id": "SHAP_03_Elevated_TDS", "tds": 1250.0, "ph": 7.3, "turbidity": 1.3},
        {"case_id": "SHAP_04_Abnormal_pH", "tds": 310.0, "ph": 5.2, "turbidity": 1.3},
        {"case_id": "SHAP_05_Combined", "tds": 1280.0, "ph": 9.2, "turbidity": 14.2},
    ]

    case_rows = []
    for c in cases:
        X = np.array([[c["tds"], c["ph"], c["turbidity"]]])
        probs = model.predict_proba(X)[0]
        pred_class = str(model.predict(X)[0])
        c_idx = classes.index(pred_class)

        t0 = time.perf_counter()
        sv = explainer.shap_values(X)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        if isinstance(sv, list):
            contrib = sv[c_idx][0]
        elif len(sv.shape) == 3:
            contrib = sv[0, :, c_idx]
        else:
            contrib = sv[0]

        ev = explainer.expected_value
        base_val = float(ev[c_idx]) if hasattr(ev, "__len__") else float(ev)
        additivity_residual = abs(float(np.sum(contrib)) + base_val - float(probs[c_idx]))

        abs_vals = np.abs(contrib)
        total_abs = float(np.sum(abs_vals))
        pcts = (abs_vals / total_abs * 100.0) if total_abs > 0 else np.array([33.33, 33.33, 33.34])

        case_rows.append({
            "case_id": c["case_id"],
            "tds": c["tds"],
            "synthetic_ph": c["ph"],
            "turbidity": c["turbidity"],
            "predicted_class": pred_class,
            "predicted_prob": round(float(probs[c_idx]), 6),
            "base_value": round(base_val, 6),
            "shap_tds": round(float(contrib[0]), 6),
            "shap_ph": round(float(contrib[1]), 6),
            "shap_turbidity": round(float(contrib[2]), 6),
            "pct_tds": round(float(pcts[0]), 2),
            "pct_ph": round(float(pcts[1]), 2),
            "pct_turbidity": round(float(pcts[2]), 2),
            "additivity_residual": round(additivity_residual, 8),
            "compute_time_ms": round(elapsed_ms, 4),
        })

    df_cases = pd.DataFrame(case_rows)
    df_cases.to_csv(out_dir / "shap_case_results.csv", index=False)

    summary_rows = []
    for feat, col in [("tds", "shap_tds"), ("ph", "shap_ph"), ("turbidity", "shap_turbidity")]:
        summary_rows.append({
            "feature": feat,
            "mean_abs_shap": round(float(np.mean(np.abs(df_cases[col]))), 6),
            "max_abs_shap": round(float(np.max(np.abs(df_cases[col]))), 6),
            "mean_compute_time_ms": round(float(df_cases["compute_time_ms"].mean()), 4),
            "max_additivity_residual": round(float(df_cases["additivity_residual"].max()), 8),
        })
    df_sum = pd.DataFrame(summary_rows)
    df_sum.to_csv(out_dir / "shap_summary_metrics.csv", index=False)

    print("=== SHAP CASE RESULTS ===")
    print(df_cases[["case_id", "predicted_class", "pct_tds", "pct_ph", "pct_turbidity", "additivity_residual", "compute_time_ms"]].to_string(index=False))
    print("\n=== SHAP GLOBAL SUMMARY ===")
    print(df_sum.to_string(index=False))


def run_forecasting_test():
    rng = np.random.default_rng(42)
    ols_errs, pers_errs = [], []
    for _ in range(10):
        slope_true = rng.uniform(5.0, 25.0)
        y = 300.0 + slope_true * np.arange(19) + rng.normal(0, 8.0, 19)
        y_hist, y_future = y[:14], y[14:]
        m, b = np.polyfit(np.arange(14), y_hist, 1)
        ols_pred = m * np.arange(14, 19) + b
        pers_pred = np.full(5, y_hist[-1])
        ols_errs.append(np.abs(y_future - ols_pred))
        pers_errs.append(np.abs(y_future - pers_pred))
    print("\n=== FORECASTING (SYNTHETIC 14->5) ===")
    print(f"OLS Linear Regression MAE: {np.mean(ols_errs):.2f} ppm | RMSE: {np.sqrt(np.mean(np.square(ols_errs))):.2f} ppm")
    print(f"Persistence Baseline MAE:  {np.mean(pers_errs):.2f} ppm | RMSE: {np.sqrt(np.mean(np.square(pers_errs))):.2f} ppm")


async def run_vision_test():
    # Generate 2 synthetic test images in memory (clear white/bright vs muddy brown)
    clear_img = np.full((120, 120, 3), 230, dtype=np.uint8)
    muddy_img = np.full((120, 120, 3), (30, 70, 120), dtype=np.uint8)  # BGR brown

    class DummyUpload:
        def __init__(self, data: bytes):
            self._data = data
        async def read(self):
            return self._data

    print("\n=== IMAGE VERIFICATION (SYNTHETIC IMAGES) ===")
    for name, img in [("synthetic_clear", clear_img), ("synthetic_muddy", muddy_img)]:
        _, buf = cv2.imencode(".png", img)
        t0 = time.perf_counter()
        res = await analyze_visual(DummyUpload(buf.tobytes()))
        ms = (time.perf_counter() - t0) * 1000.0
        print(f"{name}: {res} | time={ms:.2f} ms")


def run_federated_test():
    t0 = time.perf_counter()
    res = run_federated_clustering(num_rounds=3, sim_threshold=0.85)
    ms = (time.perf_counter() - t0) * 1000.0
    print("\n=== FEDERATED LEARNING SIMULATION ===")
    print(f"Result: {res} | time={ms:.2f} ms")


def main():
    out_dir = REPO_ROOT / "research_evaluation"
    out_dir.mkdir(parents=True, exist_ok=True)
    run_shap_evaluation(out_dir)
    run_forecasting_test()
    asyncio.run(run_vision_test())
    run_federated_test()


if __name__ == "__main__":
    main()
