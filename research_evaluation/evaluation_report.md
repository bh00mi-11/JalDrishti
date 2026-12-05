# JalDrishti — Experimental Evaluation Report

**Date:** 2026-12-04  
**Environment:** Windows 11, Python 3.13, `numpy==2.2.6`, `pandas==2.3.3`, `scikit-learn==1.9.0`, `matplotlib==3.10.8`

---

## 1. Anomaly Detection Experiment (Synthetic Held-Out Evaluation)

### 1.1 Verified Model Architecture
- **Autoencoder (`backend/ml/train_autoencoder.py`, `backend/ml/anomaly.py`):** Point-wise **`3 → 2 → 3`** Dense network (`ReLU` hidden layer, `linear` output layer). It is **not** a temporal or LSTM autoencoder.
- **Training Data:** 4,000 synthetic uniform normal samples (`TDS: 150–450 ppm`, `pH: 6.8–7.8`, `Turbidity: 0.2–2.5 NTU`), standardized using training mean `[299.25, 7.29, 1.35]` and std `[87.10, 0.29, 0.66]`.
- **Saved Threshold:** 99.5th percentile training MSE = **`1.594505`**.
- **Validation Check:** On 1,000 independent synthetic normal validation samples (`seed=999`), the saved threshold yielded **0.0000 FPR** (99th percentile validation threshold = `0.974349`).

### 1.2 Held-Out Synthetic Dataset
- **Seeds:** `[42, 101, 202, 303, 404]`
- **Design:** 6 scenarios × 30 sequences = **180 sequences** (`T = 20` samples each at 10 s intervals; **3,600 point samples** total).
- **Scenarios:** `normal_stable`, `abrupt_single`, `gradual_sustained`, `unusual_multivariate`, `sensor_offset_drift`, `isolated_spike_recovery`.

### 1.3 Quantitative Comparison (Identical Held-Out Cases)

| Method | TP | TN | FP | FN | Precision | Recall | F1-Score | FPR | Event Det. Rate | Mean Delay (samples) | Mean AE MSE | Mean Inference (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **A. Rules Only** | 268 | 2220 | 30 | 1082 | 0.8993 | 0.1985 | 0.3252 | 0.0133 | 0.7867 (118/150) | 1.127 | 7.1756 | 0.02208 |
| **B. Autoencoder Only** | 510 | 2250 | 0 | 840 | 1.0000 | 0.3778 | 0.5484 | 0.0000 | 0.5200 (78/150) | 0.000 | 7.1756 | 0.02865 |
| **C. Combined (Rules + AE)** | **700** | **2220** | **30** | **650** | **0.9589** | **0.5185** | **0.6731** | **0.0133** | **0.7867 (118/150)** | **1.127** | **7.1756** | **0.05074** |

### 1.4 Key Observations
1. **Complementarity:** Rules alone missed all 30 `unusual_multivariate` sequences (`pH ~ 4.9`, `Turbidity ~ 7.5`), whereas the autoencoder detected them with `0` sample delay. Conversely, the `3→2→3` autoencoder missed single-axis TDS jumps and gradual TDS drift because a 2D latent bottleneck reconstructs single-axis TDS excursions with low MSE.
2. **Combined Gain:** Combining rules and autoencoder (`is_ae_anomaly OR rule_type is not None`) improved point-level F1 from `0.3252` (rules) and `0.5484` (AE) to **`0.6731`** at `0.051 ms/sample`.
3. **False Positives:** All 30 FPs in Rules/Combined occurred at `t=11` in `isolated_spike_recovery` when the recovery step triggered `|ΔTDS| >= 250`.

---

## 2. SHAP Explainability & Optional Module Status

- **SHAP Explainability (`backend/routes/analyze.py`):** Implemented with `shap.TreeExplainer` over `RandomForestClassifier` (`clf.joblib`). **Execution status in sandbox:** `import shap` hung indefinitely in Python 3.13 on Windows; therefore `shap_case_results.csv` and `shap_summary_metrics.csv` are marked **unavailable** in this run.
- **Federated Learning (`backend/ml/federated_sim.py`):** **Executed successfully.** 4 simulated nodes, 3 FedAvg rounds, `node_updates_only=True`, produced 2 clusters: `[['Village A (Borewell 1)', 'Village B (Hand Pump 2)', 'Village C (Well 3)'], ['Village D (School Tank)']]`.
- **Forecasting, Vision, Alert Webhook/Escalation, MongoDB:** Not executed against live DB/external services due to sandbox socket restrictions (`WinError 10013`) and `cv2` background hang.

---

## 3. IEEE-Ready Figures
Generated in `research_evaluation/figures/` (600 DPI B&W PNG + SVG):
- `fig1_anomaly_comparison.png` / `.svg`
