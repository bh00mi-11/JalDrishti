import sys
import time
from pathlib import Path
import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "backend"))

from ml.anomaly import compute_reconstruction_error, get_autoencoder_weights

SEEDS = [42, 101, 202, 303, 404]
SEQ_LEN = 20
SEQS_PER_SCENARIO_PER_SEED = 6  # 6 * 5 seeds = 30 sequences per scenario (180 total)

def rule_based_detect(current, history_newest_first):
    """Exact rule logic from backend/routes/analyze.py (_detect_anomaly)."""
    anomaly_type = None
    if history_newest_first:
        prev = history_newest_first[0]
        tds_diff = abs(current["tds"] - prev["tds"])
        turb_diff = abs(current["turbidity"] - prev["turbidity"])
        ph_diff = abs(current["ph"] - prev["ph"])
        if tds_diff >= 250 or turb_diff >= 5.0 or ph_diff >= 1.5:
            anomaly_type = "sudden"
        elif len(history_newest_first) >= 3:
            tds_series = [r["tds"] for r in reversed(history_newest_first)] + [current["tds"]]
            diffs = np.diff(tds_series)
            if (np.all(diffs > 15) or np.all(diffs < -15)) and abs(tds_series[-1] - tds_series[0]) > 100:
                anomaly_type = "gradual"
    return anomaly_type

def generate_validation_normal(seed=999, n_samples=1000):
    rng = np.random.default_rng(seed)
    tds = rng.normal(300.0, 40.0, n_samples).clip(150.0, 450.0)
    ph = rng.normal(7.25, 0.2, n_samples).clip(6.8, 7.8)
    turb = rng.normal(1.25, 0.4, n_samples).clip(0.2, 2.5)
    return np.column_stack([tds, ph, turb])

def generate_sequences():
    rows = []
    seq_counter = 0
    for seed in SEEDS:
        rng = np.random.default_rng(seed)
        for scenario in [
            "normal_stable",
            "abrupt_single",
            "gradual_sustained",
            "unusual_multivariate",
            "sensor_offset_drift",
            "isolated_spike_recovery",
        ]:
            for _ in range(SEQS_PER_SCENARIO_PER_SEED):
                seq_counter += 1
                seq_id = f"SEQ_{seq_counter:03d}"
                tds = rng.normal(300.0, 8.0, SEQ_LEN)
                ph = rng.normal(7.2, 0.06, SEQ_LEN)
                turb = rng.normal(1.2, 0.12, SEQ_LEN)
                labels = np.zeros(SEQ_LEN, dtype=int)

                if scenario == "abrupt_single":
                    onset = 10
                    param = rng.choice(["tds", "turbidity", "ph"])
                    if param == "tds":
                        tds[onset:] += rng.uniform(350, 650)
                    elif param == "turbidity":
                        turb[onset:] += rng.uniform(7.0, 14.0)
                    else:
                        ph[onset:] += rng.choice([-2.0, 2.0])
                    labels[onset:] = 1
                elif scenario == "gradual_sustained":
                    onset = 8
                    step = rng.uniform(25.0, 45.0)
                    for t in range(onset, SEQ_LEN):
                        tds[t] += step * (t - onset + 1)
                    labels[onset:] = 1
                elif scenario == "unusual_multivariate":
                    onset = 10
                    ph[onset:] = rng.normal(4.9, 0.15, SEQ_LEN - onset)
                    turb[onset:] = rng.normal(7.5, 0.6, SEQ_LEN - onset)
                    tds[onset:] = rng.normal(360.0, 15.0, SEQ_LEN - onset)
                    labels[onset:] = 1
                elif scenario == "sensor_offset_drift":
                    onset = 8
                    drift_rate = rng.uniform(10.0, 14.0)
                    for t in range(onset, SEQ_LEN):
                        tds[t] += drift_rate * (t - onset + 1)
                    labels[onset:] = 1
                elif scenario == "isolated_spike_recovery":
                    onset = 10
                    tds[onset] += rng.uniform(400.0, 600.0)
                    turb[onset] += rng.uniform(6.0, 10.0)
                    labels[onset] = 1

                for t in range(SEQ_LEN):
                    rows.append({
                        "seq_id": seq_id,
                        "seed": seed,
                        "scenario": scenario,
                        "t": t,
                        "timestamp_sec": t * 10,
                        "tds": round(float(max(50.0, tds[t])), 3),
                        "ph": round(float(np.clip(ph[t], 3.5, 11.0)), 3),
                        "turbidity": round(float(max(0.1, turb[t])), 3),
                        "expected_anomaly": int(labels[t]),
                    })
    return pd.DataFrame(rows)

def calc_metrics(y_true, y_pred):
    tp = int(np.sum((y_true == 1) & (y_pred == 1)))
    tn = int(np.sum((y_true == 0) & (y_pred == 0)))
    fp = int(np.sum((y_true == 0) & (y_pred == 1)))
    fn = int(np.sum((y_true == 1) & (y_pred == 0)))
    prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    return {
        "tp": tp, "tn": tn, "fp": fp, "fn": fn,
        "precision": round(prec, 4), "recall": round(rec, 4),
        "f1": round(f1, 4), "fpr": round(fpr, 4),
    }

def main():
    out_dir = REPO_ROOT / "research_evaluation"
    out_dir.mkdir(parents=True, exist_ok=True)

    weights = get_autoencoder_weights()
    saved_th = weights["threshold"]

    # Validation check for threshold & FPR
    val_X = generate_validation_normal()
    val_mses = [compute_reconstruction_error(r[0], r[1], r[2])[0] for r in val_X]
    val_fpr_saved = float(np.mean(np.array(val_mses) > saved_th))
    val_th_99 = float(np.percentile(val_mses, 99.0))
    print(f"Saved AE threshold: {saved_th:.6f} | Validation FPR at saved threshold: {val_fpr_saved:.4f}")
    print(f"Validation 99th percentile threshold: {val_th_99:.6f}")

    df = generate_sequences()
    df.to_csv(out_dir / "synthetic_dataset.csv", index=False)

    case_rows = []
    for seq_id, grp in df.groupby("seq_id", sort=False):
        grp = grp.sort_values("t")
        history = []
        for _, row in grp.iterrows():
            cur = {"tds": row["tds"], "ph": row["ph"], "turbidity": row["turbidity"]}

            t0 = time.perf_counter()
            rule_type = rule_based_detect(cur, history[:5])
            t_rule_ms = (time.perf_counter() - t0) * 1000.0

            t1 = time.perf_counter()
            mse, is_ae, _ = compute_reconstruction_error(cur["tds"], cur["ph"], cur["turbidity"])
            t_ae_ms = (time.perf_counter() - t1) * 1000.0

            pred_rule = 1 if rule_type is not None else 0
            pred_ae = 1 if is_ae else 0
            pred_comb = 1 if (pred_rule == 1 or pred_ae == 1) else 0
            comb_type = rule_type if rule_type else ("novel" if is_ae else "none")

            case_rows.append({
                "seq_id": seq_id,
                "seed": row["seed"],
                "scenario": row["scenario"],
                "t": row["t"],
                "tds": cur["tds"],
                "ph": cur["ph"],
                "turbidity": cur["turbidity"],
                "expected_anomaly": row["expected_anomaly"],
                "rule_pred": pred_rule,
                "rule_type": rule_type or "none",
                "ae_mse": round(mse, 6),
                "ae_pred": pred_ae,
                "combined_pred": pred_comb,
                "combined_type": comb_type,
                "rule_time_ms": round(t_rule_ms, 5),
                "ae_time_ms": round(t_ae_ms, 5),
                "combined_time_ms": round(t_rule_ms + t_ae_ms, 5),
            })
            history.insert(0, cur)

    res_df = pd.DataFrame(case_rows)
    res_df.to_csv(out_dir / "anomaly_case_results.csv", index=False)

    summary_rows = []
    for method, pred_col, time_col in [
        ("A_Rules_Only", "rule_pred", "rule_time_ms"),
        ("B_Autoencoder_Only", "ae_pred", "ae_time_ms"),
        ("C_Combined_Rules_AE", "combined_pred", "combined_time_ms"),
    ]:
        m = calc_metrics(res_df["expected_anomaly"].values, res_df[pred_col].values)

        # Event-level metrics across sequences with actual anomalies
        ev_total = 0
        ev_detected = 0
        delays = []
        for seq_id, grp in res_df.groupby("seq_id"):
            anom_idx = grp.index[grp["expected_anomaly"] == 1].tolist()
            if not anom_idx:
                continue
            ev_total += 1
            onset_t = grp.loc[anom_idx[0], "t"]
            det_rows = grp[(grp["expected_anomaly"] == 1) & (grp[pred_col] == 1)]
            if not det_rows.empty:
                ev_detected += 1
                delays.append(float(det_rows.iloc[0]["t"] - onset_t))

        ev_rate = ev_detected / ev_total if ev_total > 0 else 0.0
        mean_delay = float(np.mean(delays)) if delays else float("nan")
        summary_rows.append({
            "method": method,
            **m,
            "event_total": ev_total,
            "event_detected": ev_detected,
            "event_detection_rate": round(ev_rate, 4),
            "mean_detection_delay_samples": round(mean_delay, 3) if not np.isnan(mean_delay) else "N/A",
            "mean_ae_mse": round(float(res_df["ae_mse"].mean()), 4),
            "mean_inference_ms": round(float(res_df[time_col].mean()), 5),
        })

    sum_df = pd.DataFrame(summary_rows)
    sum_df.to_csv(out_dir / "anomaly_summary_metrics.csv", index=False)
    print("\n=== ANOMALY SUMMARY METRICS ===")
    print(sum_df.to_string(index=False))

if __name__ == "__main__":
    main()
