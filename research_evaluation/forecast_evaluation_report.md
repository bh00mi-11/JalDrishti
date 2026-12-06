# JalDrishti — Forecasting Evaluation Report

**Date:** 2026-12-06  
**Shared Implementation:** `backend/ml/forecasting.py` (`prepare_series`, `forecast_series`)  
**Seeds:** `[42, 101, 202, 303, 404]` | **Scenarios:** 6 | **Horizons:** `24h` (hourly) & `7d` (daily)

## Summary Metrics (Synthetic Rolling-Origin Evaluation)

```
horizon            method  cases  coverage  abstention_rate    mae   rmse  cross_precision  cross_recall  cross_f1 mean_cross_err_hours  mean_latency_ms
    24h linear_regression     90       1.0              0.0 37.184 42.579             1.00        0.4211    0.5926                2.118          0.22994
    24h    moving_average     90       1.0              0.0 56.274 63.689             0.00        0.0000    0.0000                  N/A          0.10050
    24h       persistence     90       1.0              0.0 52.274 60.110             0.00        0.0000    0.0000                  N/A          0.09828
     7d linear_regression     90       1.0              0.0 38.995 43.766             0.96        0.6857    0.8000               32.085          0.11374
     7d    moving_average     90       1.0              0.0 74.400 80.262             0.00        0.0000    0.0000                  N/A          0.04918
     7d       persistence     90       1.0              0.0 56.222 63.198             0.00        0.0000    0.0000                  N/A          0.04357
```

## Notes & Limitations
- All evaluated time-series are **synthetic**; results do not represent physical field accuracy.
- Linear regression outperforms persistence/moving-average on monotonic trends (`gradual_increasing`, `gradual_decreasing`, `slow_drift`) but has higher error on `abrupt_change` and `noisy_fluctuating` series.
- Projections use BIS IS 10500:2012 `500 mg/L` (acceptable) and `2000 mg/L` (conditional permissible) references.
