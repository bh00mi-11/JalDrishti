from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime, timezone
from database import get_database
from auth import require_roles

router = APIRouter()

SEED_OBSERVATIONS = [
    {"sample_id": "PH_DRINK_T1", "sample_type": "Drinking water", "trial": 1, "ph_value": 8.01, "location": "Bench Test (Pune Lab)", "method": "handheld digital pH meter", "calibration_status": "not performed", "notes": "Mean=8.03, SD=0.0283"},
    {"sample_id": "PH_DRINK_T2", "sample_type": "Drinking water", "trial": 2, "ph_value": 8.05, "location": "Bench Test (Pune Lab)", "method": "handheld digital pH meter", "calibration_status": "not performed", "notes": "Mean=8.03, SD=0.0283"},
    {"sample_id": "PH_TAP_T1", "sample_type": "Tap water", "trial": 1, "ph_value": 7.80, "location": "Bench Test (Pune Lab)", "method": "handheld digital pH meter", "calibration_status": "not performed", "notes": "Mean=7.85, SD=0.0707"},
    {"sample_id": "PH_TAP_T2", "sample_type": "Tap water", "trial": 2, "ph_value": 7.90, "location": "Bench Test (Pune Lab)", "method": "handheld digital pH meter", "calibration_status": "not performed", "notes": "Mean=7.85, SD=0.0707"},
    {"sample_id": "PH_SALT_T1", "sample_type": "Salt water", "trial": 1, "ph_value": 7.17, "location": "Bench Test (Pune Lab)", "method": "handheld digital pH meter", "calibration_status": "not performed", "notes": "Mean=7.13, SD=0.0566"},
    {"sample_id": "PH_SALT_T2", "sample_type": "Salt water", "trial": 2, "ph_value": 7.09, "location": "Bench Test (Pune Lab)", "method": "handheld digital pH meter", "calibration_status": "not performed", "notes": "Mean=7.13, SD=0.0566"},
]

class ManualPhCreate(BaseModel):
    sample_id: str = Field(..., description="Unique sample identifier")
    sample_type: str = Field(..., description="e.g. Drinking water, Tap water, Salt water")
    trial: int = Field(1, ge=1)
    ph_value: float = Field(..., ge=0.0, le=14.0)
    location: str = Field(..., description="Monitoring location")
    node_id: Optional[str] = Field(None, description="Optional monitoring node ID (e.g. VIL-001)")
    method: str = "handheld digital pH meter"
    calibration_status: str = "not performed"
    notes: Optional[str] = None

@router.post("/seed")
async def seed_manual_ph(db=Depends(get_database)):
    col = db["manual_ph_readings"]
    inserted = 0
    for obs in SEED_OBSERVATIONS:
        existing = await col.find_one({"sample_id": obs["sample_id"]})
        if not existing:
            doc = {**obs, "observed_at": datetime.now(timezone.utc)}
            await col.insert_one(doc)
            inserted += 1
    return {"status": "ok", "inserted": inserted}

@router.get("/")
async def list_manual_ph(sample_type: Optional[str] = None, limit: int = 100, db=Depends(get_database)):
    col = db["manual_ph_readings"]
    query = {"sample_type": sample_type} if sample_type else {}
    cursor = col.find(query).sort("observed_at", -1).limit(limit)
    results = []
    async for doc in cursor:
        doc["id"] = str(doc.pop("_id"))
        if isinstance(doc.get("observed_at"), datetime):
            ts = doc["observed_at"]
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            doc["observed_at"] = ts.isoformat()
        results.append(doc)
    return results

@router.post("/", status_code=201)
async def create_manual_ph(
    entry: ManualPhCreate,
    db=Depends(get_database),
    user: dict = Depends(require_roles("officer", "supervisor", "admin")),
):
    if user["role"] != "admin" and "*" not in user.get("assigned_villages", []):
        target = entry.node_id or entry.location
        if not any(v in target for v in user.get("assigned_villages", [])):
            raise HTTPException(status_code=403, detail=f"User '{user['username']}' is not authorized for '{target}'.")
    col = db["manual_ph_readings"]
    doc = entry.model_dump()
    doc["observed_at"] = datetime.now(timezone.utc)
    res = await col.insert_one(doc)
    doc["id"] = str(res.inserted_id)
    doc.pop("_id", None)
    doc["observed_at"] = doc["observed_at"].isoformat()
    return doc
