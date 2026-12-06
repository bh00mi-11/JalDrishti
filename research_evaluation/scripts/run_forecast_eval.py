import os
os.environ["MPLCONFIGDIR"] = os.path.join(os.environ.get("TEMP", "."), "mpl_cache")

import sys
import time
from datetime import datetime, timezone, timedelta
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
EVAL_DIR = REPO_ROOT / "research_evaluation"
FIG_DIR = EVAL_DIR / "figures"
FIG_DIR.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(REPO_ROOT / "backend"))

from ml.forecasting import forecast_series, BIS_ACCEPTABLE_TDS

SEEDS = [42, 101, 202, 303, 404]
SCENARIOS = [
    "stable_normal",
    "gradual_increasing",
    "gradual_decreasing",
    "abrupt_change",
    "slow_drift",
    "noisy_fluctuating",
]
METHODS = ["persistence", "moving_average", "linear_regression"]

plt.rcParams.update({
    "font.family": "serif",
    "font.size": 9,
    "axes.edgecolor": "black",
    "axes.linewidth": 0.8,
})


def generate_series(seed: int, scenario: str, n_points: int, step_hours: float):
    rng = np.random.default_rng(seed)
    t0 = datetime(2026, 11, 1, 0, 0, tzinfo=timezone.utc)
    timestamps = [t0 + timedelta(hours=step_hours * i) for i in range(n_points)]
    t_h = np.arange(n_points, dtype=float) * step_hours

    if scenario == "stable_normal":
        y = 320.0 + rng.normal(0.0, 8.0, n_points)
    elif scenario == "gradual_increasing":
        rate = 4.5 if step_hours == 1.0 else 18.0 / 24.0
        y = 350.0 + rate * t_h + rng.normal(0.0, 6.0, n_points)
    elif scenario == "gradual_decreasing":
        rate = 4.0 if step_hours == 1.0 else 15.0 / 24.0
        y = 680.0 - rate * t_h + rng.normal(0.0, 6.0, n_points)
    elif scenario == "abrupt_change":
        y = 330.0 + rng.normal(0.0, 6.0, n_points)
        jump_idx = n_points // 2
        y[jump_idx:] += 260.0
    elif scenario == "slow_drift":
        rate = 1.8 if step_hours == 1.0 else 7.0 / 24.0
        y = 420.0 + rate * t_h + rng.normal(0.0, 5.0, n_points)
    elif scenario == "noisy_fluctuating":
        y = 450.0 + 45.0 * np.sin(t_h / (6.0 * step_hours)) + rng.normal(0.0, 28.0, n_points)
    else:
        raise ValueError(scenario)

    y = np.maximum(50.0, y)
    return timestamps, y.tolist()


def evaluate_horizon(horizon_label: str, n_points: int, step_hours: float, history_len: int, horizon_steps: int):
    horizon_hours = step_hours * horizon_steps
    dataset_rows = []
    pred_rows = []

    for seed in SEEDS:
        for scen in SCENARIOS:
            ts, vals = generate_series(seed, scen, n_points, step_hours)
            for i, (t, v) in enumerate(zip(ts, vals)):
                dataset_rows.append({
                    "horizon": horizon_label, "seed": seed, "scenario": scen,
                    "idx": i, "timestamp_utc": t.isoformat(), "tds_ppm": round(v, 3)
                })

            # Rolling-origin evaluation (3 origins per series)
            for origin in range(history_len, n_points - horizon_steps + 1, max(1, (n_points - history_len - horizon_steps) // 2 or 1)):
                hist_ts = ts[:origin]
                hist_vals = vals[:origin]
                fut_vals = vals[origin:origin + horizon_steps]
                actual_cross = any(v >= BIS_ACCEPTABLE_TDS for v in fut_vals) and (hist_vals[-1] < BIS_ACCEPTABLE_TDS)
                actual_cross_h = None
                if actual_cross:
                    first_idx = next(k for k, v in enumerate(fut_vals) if v >= BIS_ACCEPTABLE_TDS)
                    actual_cross_h = (first_idx + 1) * step_hours

                for method in METHODS:
                    t0_perf = time.perf_counter()
                    res = forecast_series(hist_ts, hist_vals, horizon_hours=horizon_hours, steps=horizon_steps, method=method)
                    lat_ms = (time.perf_counter() - t0_perf) * 1000.0

                    abstained = res["status"] != "ok"
                    preds = res["trend"] if not abstained else [np.nan] * horizon_steps
                    mae = float(np.mean(np.abs(np.array(fut_vals) - np.array(preds)))) if not abstained else np.nan
                    rmse = float(np.sqrt(np.mean(np.square(np.array(fut_vals) - np.array(preds))))) if not abstained else np.nan

                    pred_cross_h = res.get("hours_to_acceptable_500")
                    pred_cross = (pred_cross_h is not None) and (hist_vals[-1] < BIS_ACCEPTABLE_TDS)
                    cross_err_h = abs(pred_cross_h - actual_cross_h) if (actual_cross and pred_cross and pred_cross_h is not None and actual_cross_h is not None) else np.nan

                    pred_rows.append({
                        "horizon": horizon_label, "seed": seed, "scenario": scen,
                        "origin_idx": origin, "method": method, "abstained": abstained,
                        "actual_final": round(fut_vals[-1], 3),
                        "pred_final": round(preds[-1], 3) if not abstained else np.nan,
                        "mae": round(mae, 4) if not np.isnan(mae) else np.nan,
                        "rmse": round(rmse, 4) if not np.isnan(rmse) else np.nan,
                        "actual_cross": actual_cross, "pred_cross": pred_cross,
                        "cross_err_hours": round(cross_err_h, 3) if not np.isnan(cross_err_h) else np.nan,
                        "latency_ms": round(lat_ms, 5),
                    })
    return pd.DataFrame(dataset_rows), pd.DataFrame(pred_rows)


def main():
    ds_24, pr_24 = evaluate_horizon("24h", n_points=72, step_hours=1.0, history_len=24, horizon_steps=24)
    ds_7d, pr_7d = evaluate_horizon("7d", n_points=21, step_hours=24.0, history_len=7, horizon_steps=7)

    ds_all = pd.concat([ds_24, ds_7d], ignore_index=True)
    pr_all = pd.concat([pr_24, pr_7d], ignore_index=True)
    ds_all.to_csv(EVAL_DIR / "forecast_dataset.csv", index=False)
    pr_all.to_csv(EVAL_DIR / "forecast_predictions.csv", index=False)

    # Summary metrics by horizon & method
    sum_rows = []
    for (hor, meth), grp in pr_all.groupby(["horizon", "method"]):
        tp = int(np.sum(grp["actual_cross"] & grp["pred_cross"]))
        fp = int(np.sum((~grp["actual_cross"]) & grp["pred_cross"]))
        fn = int(np.sum(grp["actual_cross"] & (~grp["pred_cross"])))
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
        sum_rows.append({
            "horizon": hor, "method": meth, "cases": len(grp),
            "coverage": round(1.0 - float(grp["abstained"].mean()), 4),
            "abstention_rate": round(float(grp["abstained"].mean()), 4),
            "mae": round(float(grp["mae"].mean()), 3),
            "rmse": round(float(grp["rmse"].mean()), 3),
            "cross_precision": round(prec, 4), "cross_recall": round(rec, 4), "cross_f1": round(f1, 4),
            "mean_cross_err_hours": round(float(grp["cross_err_hours"].mean()), 3) if grp["cross_err_hours"].notna().any() else "N/A",
            "mean_latency_ms": round(float(grp["latency_ms"].mean()), 5),
        })
    sum_df = pd.DataFrame(sum_rows)
    sum_df.to_csv(EVAL_DIR / "forecast_summary_metrics.csv", index=False)

    # Seed breakdown (mean +/- SD)
    seed_df = pr_all.groupby(["horizon", "method", "seed"], as_index=False)[["mae", "rmse"]].mean()
    seed_df.to_csv(EVAL_DIR / "forecast_seed_breakdown.csv", index=False)

    # Scenario breakdown
    scen_df = pr_all.groupby(["horizon", "scenario", "method"], as_index=False)[["mae", "rmse"]].mean()
    scen_df.to_csv(EVAL_DIR / "forecast_scenario_breakdown.csv", index=False)

    print("=== FORECAST SUMMARY METRICS ===")
    print(sum_df.to_string(index=False))

    # Plot 1: Actual vs Predicted (24h gradual_increasing, seed=42)
    ts, vals = generate_series(42, "gradual_increasing", 72, 1.0)
    res_lr = forecast_series(ts[:24], vals[:24], horizon_hours=24.0, steps=24, method="linear_regression")
    res_pe = forecast_series(ts[:24], vals[:24], horizon_hours=24.0, steps=24, method="persistence")
    fig, ax = plt.subplots(figsize=(5.2, 2.8))
    ax.plot(range(48), vals[:48], color="black", linewidth=1.3, label="Actual TDS")
    ax.plot(range(24, 48), res_lr["trend"], color="#333333", linestyle="--", linewidth=1.4, label="Linear Regression (24h)")
    ax.plot(range(24, 48), res_pe["trend"], color="#777777", linestyle=":", linewidth=1.4, label="Persistence")
    ax.axhline(500, color="black", linestyle="-.", linewidth=0.8, label="BIS Acceptable (500 mg/L)")
    ax.set_xlabel("Elapsed Time (Hours)")
    ax.set_ylabel("TDS (mg/L)")
    ax.set_title("Actual vs. Predicted TDS (24h Horizon, Synthetic Gradual Increase)")
    ax.legend(fontsize=7, frameon=True, edgecolor="black")
    ax.grid(linestyle=":", linewidth=0.5, color="#999999")
    fig.tight_layout()
    fig.savefig(FIG_DIR / "fig4_forecast_actual_vs_pred.png", dpi=600)
    fig.savefig(FIG_DIR / "fig4_forecast_actual_vs_pred.svg")
    plt.close(fig)

    # Plot 2: MAE & RMSE comparison (24h)
    sub = sum_df[sum_df["horizon"] == "24h"]
    fig, ax = plt.subplots(figsize=(4.6, 2.8))
    x = np.arange(len(sub))
    ax.bar(x - 0.18, sub["mae"], 0.35, label="MAE", color="#333333", edgecolor="black")
    ax.bar(x + 0.18, sub["rmse"], 0.35, label="RMSE", color="#aaaaaa", edgecolor="black", hatch="///")
    ax.set_xticks(x)
    ax.set_xticklabels(sub["method"])
    ax.set_ylabel("Error (mg/L)")
    ax.set_title("24-Hour Horizon Forecasting Error Comparison")
    ax.legend(fontsize=8, frameon=True, edgecolor="black")
    ax.grid(axis="y", linestyle=":", linewidth=0.5, color="#999999")
    fig.tight_layout()
    fig.savefig(FIG_DIR / "fig5_forecast_mae_rmse.png", dpi=600)
    fig.savefig(FIG_DIR / "fig5_forecast_mae_rmse.svg")
    plt.close(fig)

    # Plot 3: Threshold-crossing example
    fig, ax = plt.subplots(figsize=(4.8, 2.7))
    ax.plot(range(24), vals[:24], color="black", linewidth=1.3, label="Observed History")
    ax.plot(range(24, 48), res_lr["trend"], color="black", linestyle="--", linewidth=1.3, label="OLS Projection")
    ax.axhline(500, color="#444444", linestyle="-.", linewidth=0.9, label="BIS 500 mg/L")
    if res_lr["hours_to_acceptable_500"] is not None:
        cx = 24 + res_lr["hours_to_acceptable_500"]
        ax.axvline(cx, color="black", linestyle=":", linewidth=1.0, label=f"Predicted Crossing (+{res_lr['hours_to_acceptable_500']}h)")
    ax.set_xlabel("Elapsed Time (Hours)")
    ax.set_ylabel("TDS (mg/L)")
    ax.set_title("Threshold-Crossing Time Estimation (BIS 500 mg/L)")
    ax.legend(fontsize=7, frameon=True, edgecolor="black")
    ax.grid(linestyle=":", linewidth=0.5, color="#999999")
    fig.tight_layout()
    fig.savefig(FIG_DIR / "fig6_forecast_threshold_crossing.png", dpi=600)
    fig.savefig(FIG_DIR / "fig6_forecast_threshold_crossing.svg")
    plt.close(fig)

    # Save report
    report = f"""# JalDrishti — Forecasting Evaluation Report

**Date:** 2026-12-06  
**Shared Implementation:** `backend/ml/forecasting.py` (`prepare_series`, `forecast_series`)  
**Seeds:** `[42, 101, 202, 303, 404]` | **Scenarios:** 6 | **Horizons:** `24h` (hourly) & `7d` (daily)

## Summary Metrics (Synthetic Rolling-Origin Evaluation)

```
{sum_df.to_string(index=False)}
```

## Notes & Limitations
- All evaluated time-series are **synthetic**; results do not represent physical field accuracy.
- Linear regression outperforms persistence/moving-average on monotonic trends (`gradual_increasing`, `gradual_decreasing`, `slow_drift`) but has higher error on `abrupt_change` and `noisy_fluctuating` series.
- Projections use BIS IS 10500:2012 `500 mg/L` (acceptable) and `2000 mg/L` (conditional permissible) references.
"""
    (EVAL_DIR / "forecast_evaluation_report.md").write_text(report, encoding="utf-8")
    print("Saved all forecast CSVs, report, and 600 DPI IEEE plots.")


if __name__ == "__main__":
    main()
