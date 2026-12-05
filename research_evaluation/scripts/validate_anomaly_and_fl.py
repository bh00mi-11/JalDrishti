import sys
from pathlib import Path
import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parents[2]
EVAL_DIR = REPO_ROOT / "research_evaluation"
sys.path.insert(0, str(REPO_ROOT / "backend"))

from ml.federated_sim import generate_local_node_data, LocalLogisticNode, cosine_similarity


def validate_anomaly_breakdowns():
    df = pd.read_csv(EVAL_DIR / "anomaly_case_results.csv")
    print("=== PRIORITY 2: SCENARIO-WISE METRICS (COMBINED C_Rules_AE) ===")
    scen_rows = []
    for scen, grp in df.groupby("scenario"):
        y_t = grp["expected_anomaly"].values
        for m_name, p_col in [("Rules", "rule_pred"), ("AE", "ae_pred"), ("Combined", "combined_pred")]:
            y_p = grp[p_col].values
            tp = int(np.sum((y_t == 1) & (y_p == 1)))
            tn = int(np.sum((y_t == 0) & (y_p == 0)))
            fp = int(np.sum((y_t == 0) & (y_p == 1)))
            fn = int(np.sum((y_t == 1) & (y_p == 0)))
            prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
            rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
            f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
            fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
            scen_rows.append({
                "scenario": scen, "method": m_name,
                "tp": tp, "fp": fp, "fn": fn, "tn": tn,
                "precision": round(prec, 4), "recall": round(rec, 4),
                "f1": round(f1, 4), "fpr": round(fpr, 4),
            })
    scen_df = pd.DataFrame(scen_rows)
    scen_df.to_csv(EVAL_DIR / "anomaly_scenario_breakdown.csv", index=False)
    print(scen_df.to_string(index=False))

    print("\n=== PRIORITY 2: SEED-WISE MEAN +/- SD (COMBINED) ===")
    seed_metrics = []
    for seed, grp in df.groupby("seed"):
        y_t = grp["expected_anomaly"].values
        y_p = grp["combined_pred"].values
        tp = int(np.sum((y_t == 1) & (y_p == 1)))
        tn = int(np.sum((y_t == 0) & (y_p == 0)))
        fp = int(np.sum((y_t == 0) & (y_p == 1)))
        fn = int(np.sum((y_t == 1) & (y_p == 0)))
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
        seed_metrics.append({"seed": seed, "precision": prec, "recall": rec, "f1": f1, "fpr": fpr})
    sm_df = pd.DataFrame(seed_metrics)
    sm_df.to_csv(EVAL_DIR / "anomaly_seed_breakdown.csv", index=False)
    for col in ["precision", "recall", "f1", "fpr"]:
        print(f"  {col}: mean={sm_df[col].mean():.4f}, std={sm_df[col].std(ddof=1):.4f}")


def verify_federated_learning():
    print("\n=== PRIORITY 3: FEDERATED LEARNING VERIFICATION ===")
    local_data = generate_local_node_data(seed=42)
    nodes = [LocalLogisticNode(vid, d["X"], d["y"]) for vid, d in local_data.items()]
    print(f"Nodes: {len(nodes)}, Samples per node: {[len(n.X) for n in nodes]}")
    gw = np.zeros(3, dtype=float)
    gb = 0.0
    print(f"Initial global weights: w={gw.tolist()}, b={gb}")

    # Payload size: 3 float64 weights + 1 float64 bias = 32 bytes per node per round
    payload_bytes = (gw.nbytes + 8)
    print(f"Update payload per node per round: {payload_bytes} bytes (float64: 3 weights + 1 bias)")

    for r in range(1, 4):
        updates = [n.train_local_epoch(gw, gb) for n in nodes]
        gw = gw + np.mean([u["delta_w"] for u in updates], axis=0)
        gb = gb + float(np.mean([u["delta_b"] for u in updates]))
        # Evaluate global model accuracy on pooled local datasets (offline eval only)
        accs = []
        for n in nodes:
            z = np.clip(np.dot(n.X, gw) + gb, -15.0, 15.0)
            preds = (1.0 / (1.0 + np.exp(-z)) >= 0.5).astype(float)
            accs.append(float(np.mean(preds == n.y)))
        print(f"  Round {r}: global_w={np.round(gw, 5).tolist()}, global_b={gb:.5f}, mean_acc={np.mean(accs):.4f}")


if __name__ == "__main__":
    validate_anomaly_breakdowns()
    verify_federated_learning()
