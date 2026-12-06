from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional, Tuple
import numpy as np

BIS_ACCEPTABLE_TDS = 500.0
BIS_PERMISSIBLE_TDS = 2000.0
INVALID_TDS_STATUSES = {"ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE"}


def _to_utc(ts: Any) -> Optional[datetime]:
    if isinstance(ts, datetime):
        return ts.replace(tzinfo=timezone.utc) if ts.tzinfo is None else ts.astimezone(timezone.utc)
    if isinstance(ts, str):
        try:
            s = ts.replace("Z", "+00:00")
            dt = datetime.fromisoformat(s)
            return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
        except Exception:
            return None
    return None


def prepare_series(
    records: List[Dict[str, Any]],
    village_id: str,
    allow_uncalibrated: bool = True,
) -> Tuple[List[datetime], List[float], Dict[str, Any]]:
    """
    Filters records strictly for `village_id`, excludes invalid/out-of-range TDS,
    sorts chronologically, and deduplicates identical timestamps (keeping latest).
    """
    filtered = []
    excluded_invalid = 0
    for r in records:
        r_vid = r.get("village_id") or r.get("village")
        if r_vid != village_id:
            continue
        status = r.get("tds_status")
        if status in INVALID_TDS_STATUSES:
            excluded_invalid += 1
            continue
        if not allow_uncalibrated and status == "UNCALIBRATED":
            excluded_invalid += 1
            continue
        if "tds" not in r or r["tds"] is None:
            continue
        ts = _to_utc(r.get("timestamp"))
        if ts is None:
            continue
        filtered.append((ts, float(r["tds"])))

    # Sort chronologically and deduplicate identical timestamps (keep last)
    filtered.sort(key=lambda x: x[0])
    dedup: Dict[datetime, float] = {}
    for ts, val in filtered:
        dedup[ts] = val

    timestamps = list(dedup.keys())
    values = list(dedup.values())
    meta = {
        "valid_count": len(values),
        "excluded_invalid": excluded_invalid,
        "provisional_uncalibrated": any(r.get("tds_status") == "UNCALIBRATED" for r in records if (r.get("village_id") or r.get("village")) == village_id),
    }
    return timestamps, values, meta


def forecast_series(
    timestamps: List[datetime],
    values: List[float],
    horizon_hours: float = 24.0,
    steps: int = 5,
    method: str = "linear_regression",
    ma_window: int = 5,
) -> Dict[str, Any]:
    """
    Deterministic timestamp-aware forecasting.
    Supports: 'persistence', 'moving_average', 'linear_regression'.
    Abstains if fewer than 3 valid points or zero elapsed time span.
    """
    if len(timestamps) < 3 or len(values) < 3:
        return {
            "status": "insufficient_data",
            "reason": f"Need at least 3 valid timestamped readings (found {len(values)}).",
            "method": method,
            "horizon_hours": horizon_hours,
            "trend": [],
            "forecast_timestamps": [],
            "hours_to_acceptable_500": None,
            "hours_to_permissible_2000": None,
        }

    t0 = timestamps[0]
    t_hours = np.array([(ts - t0).total_seconds() / 3600.0 for ts in timestamps], dtype=float)
    y = np.array(values, dtype=float)
    t_last = float(t_hours[-1])

    if t_last <= 0.0:
        return {
            "status": "insufficient_data",
            "reason": "Elapsed time span is zero after deduplication.",
            "method": method,
            "horizon_hours": horizon_hours,
            "trend": [],
            "forecast_timestamps": [],
            "hours_to_acceptable_500": None,
            "hours_to_permissible_2000": None,
        }

    step_h = horizon_hours / float(steps)
    future_t = np.array([t_last + step_h * (i + 1) for i in range(steps)], dtype=float)
    future_ts = [(timestamps[-1] + timedelta(hours=step_h * (i + 1))).isoformat() for i in range(steps)]

    slope_per_hour = 0.0
    if method == "persistence":
        preds = np.full(steps, y[-1], dtype=float)
    elif method == "moving_average":
        w = min(ma_window, len(y))
        preds = np.full(steps, float(np.mean(y[-w:])), dtype=float)
    elif method == "linear_regression":
        slope_per_hour, intercept = np.polyfit(t_hours, y, 1)
        preds = slope_per_hour * future_t + intercept
    else:
        raise ValueError(f"Unknown forecasting method: {method}")

    preds = np.maximum(0.0, preds)
    trend = [round(float(v), 2) for v in preds]

    def _crossing_hours(threshold: float) -> Optional[float]:
        if method != "linear_regression" or slope_per_hour <= 0.0:
            return None
        current_est = slope_per_hour * t_last + intercept
        if current_est >= threshold:
            return 0.0
        hrs = (threshold - current_est) / slope_per_hour
        if hrs <= horizon_hours:
            return round(float(hrs), 2)
        return None

    return {
        "status": "ok",
        "method": method,
        "horizon_hours": horizon_hours,
        "slope_ppm_per_hour": round(float(slope_per_hour), 4),
        "trend": trend,
        "forecast_timestamps": future_ts,
        "hours_to_acceptable_500": _crossing_hours(BIS_ACCEPTABLE_TDS),
        "hours_to_permissible_2000": _crossing_hours(BIS_PERMISSIBLE_TDS),
        "bis_acceptable_mg_l": BIS_ACCEPTABLE_TDS,
        "bis_permissible_mg_l": BIS_PERMISSIBLE_TDS,
    }
