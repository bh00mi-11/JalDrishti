from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from pathlib import Path
import joblib
import numpy as np
import shap

router = APIRouter()

class WaterSampleRequest(BaseModel):
    tds: float = Field(..., description="Total Dissolved Solids in ppm")
    ph: float = Field(..., description="pH value")
    turbidity: float = Field(..., description="Turbidity in NTU")
    tds_status: Optional[str] = None
    turbidity_unit: Optional[str] = None
    turbidity_status: Optional[str] = None
    ph_is_manual_placeholder: Optional[bool] = False

def _validate_model_inputs(tds_status: Optional[str], turbidity_unit: Optional[str], turbidity_status: Optional[str], ph_is_placeholder: Optional[bool]):
    if turbidity_unit == "V_uncalibrated" or turbidity_status in ("UNCALIBRATED_OPTICAL", "ZERO_OR_OPEN_CIRCUIT"):
        raise HTTPException(status_code=422, detail="Uncalibrated optical turbidity voltage cannot be evaluated as NTU.")
    if tds_status in ("ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE"):
        raise HTTPException(status_code=422, detail=f"Invalid TDS measurement status for model/screening: {tds_status}")
    if ph_is_placeholder:
        raise HTTPException(status_code=422, detail="Placeholder pH cannot be used for regulatory screening or trained models.")

_model = None
_explainer = None

def get_model_and_explainer():
    global _model, _explainer
    if _model is None:
        model_path = Path(__file__).resolve().parent.parent / "ml" / "clf.joblib"
        if not model_path.exists():
            # If not yet trained, run the trainer
            from ml.train_classifier import main as train_model
            train_model()
        _model = joblib.load(model_path)
        _explainer = shap.TreeExplainer(_model)
    return _model, _explainer

@router.post("/")
async def analyze_sample(request: WaterSampleRequest):
    _validate_model_inputs(request.tds_status, request.turbidity_unit, request.turbidity_status, request.ph_is_manual_placeholder)
    try:
        model, explainer = get_model_and_explainer()
        features = np.array([[request.tds, request.ph, request.turbidity]])

        # Predict class
        status = model.predict(features)[0]

        # Calculate SHAP values
        shap_values = explainer.shap_values(features)

        # Handle multiclass vs single class format from TreeExplainer
        classes = list(model.classes_)
        class_idx = classes.index(status) if status in classes else 0

        # shap_values can be a list of arrays (one per class) or a 3D array (samples, features, classes)
        if isinstance(shap_values, list):
            contrib = shap_values[class_idx][0]
        elif len(shap_values.shape) == 3:
            contrib = shap_values[0, :, class_idx]
        else:
            contrib = shap_values[0]

        abs_vals = np.abs(contrib)
        total_abs = np.sum(abs_vals)

        if total_abs > 0:
            pcts = (abs_vals / total_abs) * 100.0
        else:
            pcts = np.array([33.33, 33.33, 33.34])

        shap_breakdown = {
            "tds": round(float(pcts[0]), 2),
            "ph": round(float(pcts[1]), 2),
            "turbidity": round(float(pcts[2]), 2),
        }

        return {
            "status": str(status),
            "shap": shap_breakdown
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Analysis error: {str(e)}")

from fastapi import Depends
from database import get_database

async def _compute_forecast(village_id: str, db):
    # Try querying with village_id, village, or fall back to recent readings
    query = {"$or": [{"village_id": village_id}, {"village": village_id}]}
    cursor = db["sensor_readings"].find(query).sort("timestamp", -1).limit(14)
    readings = []
    async for doc in cursor:
        readings.append(doc)

    if not readings:
        # Fallback to general sensor readings if village-specific field is not present
        cursor = db["sensor_readings"].find().sort("timestamp", -1).limit(14)
        async for doc in cursor:
            readings.append(doc)

    if not readings:
        raise HTTPException(status_code=404, detail="No readings found for forecast")

    # Order readings chronologically (oldest to newest)
    readings.reverse()

    tds_values = [
        float(r["tds"]) for r in readings
        if "tds" in r and r.get("tds_status") not in ("ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE")
    ]
    if len(tds_values) < 2:
        return {
            "days_to_unsafe": None,
            "trend": [round(tds_values[0], 2)] * 5 if tds_values else []
        }

    # Fit linear regression: TDS vs time steps (0, 1, ..., n-1)
    n = len(tds_values)
    x = np.arange(n)
    y = np.array(tds_values)

    # slope (m) and intercept (c): y = mx + c
    slope, intercept = np.polyfit(x, y, 1)

    # Predict next 5 steps: n, n+1, n+2, n+3, n+4
    future_x = np.arange(n, n + 5)
    future_pred = slope * future_x + intercept
    trend = [round(float(max(0, val)), 2) for val in future_pred]

    # If the trend is flat or falling, return days_to_unsafe = null
    # WHO/IS 10500 unsafe limit for TDS is 1000 ppm
    UNSAFE_TDS_THRESHOLD = 1000.0

    if slope <= 0:
        days_to_unsafe = None
    else:
        current_tds = y[-1]
        if current_tds >= UNSAFE_TDS_THRESHOLD:
            days_to_unsafe = 0.0
        else:
            steps_to_unsafe = (UNSAFE_TDS_THRESHOLD - current_tds) / slope
            days_to_unsafe = round(float(steps_to_unsafe), 2)

    return {
        "days_to_unsafe": days_to_unsafe,
        "trend": trend
    }

@router.get("/forecast/{village_id}")
async def get_forecast(village_id: str, db=Depends(get_database)):
    return await _compute_forecast(village_id, db)

# Support direct path /api/forecast/{village_id} as well
@router.get("/api/forecast/{village_id}")
async def get_forecast_api_prefix(village_id: str, db=Depends(get_database)):
    return await _compute_forecast(village_id, db)

from ml.anomaly import compute_reconstruction_error
from typing import Optional

class AnomalyRequest(BaseModel):
    tds: float = Field(..., description="Total Dissolved Solids in ppm")
    ph: float = Field(..., description="pH level")
    turbidity: float = Field(..., description="Turbidity in NTU")
    village_id: Optional[str] = Field(None, description="Optional village identifier to fetch recent readings")
    tds_status: Optional[str] = None
    turbidity_unit: Optional[str] = None
    turbidity_status: Optional[str] = None
    ph_is_manual_placeholder: Optional[bool] = False

async def _detect_anomaly(request: AnomalyRequest, db):
    _validate_model_inputs(request.tds_status, request.turbidity_unit, request.turbidity_status, request.ph_is_manual_placeholder)
    # 1. Run NumPy autoencoder forward pass for novel anomalies
    mse, is_ae_anomaly, threshold = compute_reconstruction_error(request.tds, request.ph, request.turbidity)

    # 2. Rule-based check against historical readings for sudden vs gradual
    # Look up last readings for this village (or recent readings in general)
    query = {}
    if request.village_id:
        query = {"$or": [{"village_id": request.village_id}, {"village": request.village_id}]}
    
    cursor = db["sensor_readings"].find(query).sort("timestamp", -1).limit(5)
    recent = []
    async for doc in cursor:
        recent.append(doc)

    anomaly_type = None

    if recent:
        prev = recent[0]
        prev_tds = float(prev.get("tds", request.tds))
        prev_ph = float(prev.get("ph", request.ph))
        prev_turb = float(prev.get("turbidity", request.turbidity))

        # Check for sudden deviation from the immediate previous reading
        tds_diff = abs(request.tds - prev_tds)
        turb_diff = abs(request.turbidity - prev_turb)
        ph_diff = abs(request.ph - prev_ph)

        if tds_diff >= 250 or turb_diff >= 5.0 or ph_diff >= 1.5:
            anomaly_type = "sudden"
        elif len(recent) >= 3:
            # Check for gradual monotonic drift across last 3+ readings
            tds_series = [float(r.get("tds", 0)) for r in reversed(recent)] + [request.tds]
            diffs = np.diff(tds_series)
            if (np.all(diffs > 15) or np.all(diffs < -15)) and abs(tds_series[-1] - tds_series[0]) > 100:
                anomaly_type = "gradual"

    # If rule-based didn't catch sudden or gradual, but autoencoder flagged it, it's a novel signature
    if is_ae_anomaly and not anomaly_type:
        anomaly_type = "novel"

    # Flag whether any anomaly is present
    is_anomaly = bool(is_ae_anomaly or (anomaly_type is not None))

    return {
        "reconstruction_error": round(float(mse), 4),
        "is_anomaly": is_anomaly,
        "type": anomaly_type
    }

@router.post("/anomaly")
async def detect_anomaly(request: AnomalyRequest, db=Depends(get_database)):
    return await _detect_anomaly(request, db)

@router.post("/api/anomaly")
async def detect_anomaly_api_prefix(request: AnomalyRequest, db=Depends(get_database)):
    return await _detect_anomaly(request, db)
