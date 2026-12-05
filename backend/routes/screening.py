from fastapi import APIRouter, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone
from database import get_database

router = APIRouter()

class PartialScreeningRequest(BaseModel):
    village_id: str = "VIL-001"
    tds: Optional[float] = None
    tds_status: Optional[str] = None
    ph: Optional[float] = None
    ph_is_verified: bool = False
    turbidity: Optional[float] = None
    turbidity_unit: Optional[str] = None
    turbidity_status: Optional[str] = None
    sample_id: Optional[str] = None

@router.post("/partial")
async def run_partial_screening(req: PartialScreeningRequest, db=Depends(get_database)):
    """
    Deterministic partial screening pathway for incomplete or uncalibrated sensor sets.
    Never sends uncalibrated optical voltage to ML/NTU screening.
    Never automatically classifies water as potable/safe.
    """
    tds_usable = req.tds is not None and req.tds_status not in ("ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE")
    ph_usable = req.ph is not None and req.ph_is_verified
    turb_usable = req.turbidity is not None and req.turbidity_unit == "NTU"

    evaluated_params = []
    reasons = []
    screening_status = "Insufficient data"

    if not tds_usable and not ph_usable and not turb_usable:
        screening_status = "Insufficient data"
        reasons.append("No calibrated or verified parameters available for screening.")
    else:
        exceeds = False
        caution = False

        if tds_usable:
            evaluated_params.append("TDS")
            if req.tds > 2000:
                exceeds = True
                reasons.append(f"TDS ({req.tds:.2f} ppm) exceeds BIS IS 10500:2012 permissible limit (2000 mg/L).")
            elif req.tds > 500:
                caution = True
                reasons.append(f"TDS ({req.tds:.2f} ppm) exceeds BIS IS 10500:2012 acceptable limit (500 mg/L).")
            else:
                reasons.append(f"TDS ({req.tds:.2f} ppm) is within BIS acceptable limit (<= 500 mg/L).")

        if ph_usable:
            evaluated_params.append("pH")
            if req.ph < 6.5 or req.ph > 8.5:
                exceeds = True
                reasons.append(f"Manual pH ({req.ph:.2f}) is outside BIS IS 10500:2012 range (6.5-8.5).")
            else:
                reasons.append(f"Manual pH ({req.ph:.2f}) is within BIS range (6.5-8.5).")

        if turb_usable:
            evaluated_params.append("Turbidity")
            if req.turbidity > 5.0:
                exceeds = True
                reasons.append(f"Turbidity ({req.turbidity:.2f} NTU) exceeds permissible limit (5 NTU).")
            elif req.turbidity > 1.0:
                caution = True
                reasons.append(f"Turbidity ({req.turbidity:.2f} NTU) exceeds acceptable limit (1 NTU).")

        if exceeds:
            screening_status = "Exceeds reference limits"
        elif caution:
            screening_status = "Caution"
        else:
            screening_status = "Within reference limits"

    if turb_usable and tds_usable and ph_usable:
        verification_status = "Verified"
    elif evaluated_params:
        verification_status = "Partial"
    else:
        verification_status = "Unverified"

    combined_label = f"{screening_status} – {verification_status}"
    if screening_status == "Within reference limits" and verification_status == "Partial":
        combined_label = "Within Limits – Partial"

    doc = {
        "village_id": req.village_id,
        "sample_id": req.sample_id,
        "screening_status": screening_status,
        "verification_status": verification_status,
        "combined_status": combined_label,
        "evaluated_params": evaluated_params,
        "reasons": reasons,
        "created_at": datetime.now(timezone.utc),
    }
    res = await db["screening_results"].insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    doc["created_at"] = doc["created_at"].isoformat()
    return doc
