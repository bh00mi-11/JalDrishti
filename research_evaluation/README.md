# JalDrishti Research Evaluation

This directory contains reproducible evaluation scripts, synthetic datasets, metrics, and IEEE-ready figures for **JalDrishti: Explainable Water Quality Risk Monitoring for Rural Communities**.

## Structure
- `scripts/run_anomaly_eval.py` — 5-seed, 6-scenario anomaly detection benchmark (Rules vs. Autoencoder vs. Combined).
- `scripts/run_shap_and_modules.py` — SHAP `TreeExplainer` evaluation + forecasting, vision, and federated tests.
- `scripts/run_module_tests.py` — Standalone forecasting, vision, and federated tests.
- `scripts/generate_ieee_plots.py` — Generates 600 DPI B&W PNG and SVG IEEE figures in `figures/`.
- `implementation_audit.md` — Line-by-line audit of all implemented vs. simulated vs. planned features.
- `evaluation_report.md` — Verified numerical results and limitations.
- `execution_log.txt` — Exact command outputs and failed/blocked runs.
- `requirements_evaluation.txt` — Exact Python package versions.

## Reproduce
```powershell
python research_evaluation/scripts/run_anomaly_eval.py
python research_evaluation/scripts/run_shap_and_modules.py
python research_evaluation/scripts/generate_ieee_plots.py
```
