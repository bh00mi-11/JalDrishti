from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import Response
from typing import List, Optional
from database import get_database
from schemas import SensorReadingCreate, SensorReadingResponse
from datetime import datetime, timezone, timedelta
import csv
import io

IST = timezone(timedelta(hours=5, minutes=30))

def _ensure_utc(ts: datetime) -> datetime:
    if ts.tzinfo is None:
        return ts.replace(tzinfo=timezone.utc)
    return ts.astimezone(timezone.utc)

router = APIRouter()

@router.post("/", response_model=SensorReadingResponse, status_code=201)
async def create_reading(reading: SensorReadingCreate, db=Depends(get_database)):
    reading_dict = reading.dict()
    reading_dict["timestamp"] = datetime.now(timezone.utc)

    # Validate device/village association; preserve VIL-001 backward compatibility
    if reading.node_id:
        reg = await db["villages"].find_one({"node_id": reading.node_id})
        if not reg:
            raise HTTPException(status_code=404, detail=f"Unregistered node_id: {reading.node_id}")
        reading_dict["village_id"] = reg["id"]
    elif not reading.village_id:
        reading_dict["village_id"] = "VIL-001"
    
    result = await db["sensor_readings"].insert_one(reading_dict)
    
    if not result.inserted_id:
        raise HTTPException(status_code=500, detail="Failed to insert reading")
    
    created_reading = await db["sensor_readings"].find_one({"_id": result.inserted_id})
    created_reading["id"] = str(created_reading["_id"])

    # Autonomous server-side evaluation & alerting (never fails ingestion)
    try:
        from routes.alerts import create_and_dispatch_alert_internal
        vid = reading_dict.get("village_id", "VIL-001")
        tds_val = float(reading_dict.get("tds", 0))
        ph_val = float(reading_dict.get("ph", 7.0))
        turb_val = float(reading_dict.get("turbidity", 0))
        tds_st = reading_dict.get("tds_status")

        if tds_st in ("ZERO_FLOOR_OR_IN_AIR", "OUT_OF_RANGE"):
            await create_and_dispatch_alert_internal(
                database=db, village=vid, status_label="Sensor Fault / Out-of-Range",
                tds=tds_val, ph=ph_val, turbidity=turb_val,
                reason=f"Sensor maintenance required: tds_status={tds_st}",
                alert_source="SYSTEM_AUTO", alert_category="SENSOR_FAULT",
                trigger_reading_id=created_reading["id"],
            )
        elif tds_val > 500.0:
            await create_and_dispatch_alert_internal(
                database=db, village=vid, status_label="Preliminary: Outside Reference Limits",
                tds=tds_val, ph=ph_val, turbidity=turb_val,
                reason=f"Preliminary TDS ({tds_val:.2f} ppm) exceeds BIS 500 mg/L reference",
                alert_source="SYSTEM_AUTO", alert_category="PRELIMINARY_RISK",
                trigger_reading_id=created_reading["id"],
            )
    except Exception as e:
        print(f"[Auto-Alert Hook Warning]: {e}")

    return created_reading

@router.get("/", response_model=List[SensorReadingResponse])
async def get_readings(limit: int = 100, village_id: Optional[str] = None, node_id: Optional[str] = None, db=Depends(get_database)):
    readings = []
    query = {}
    if node_id:
        query["node_id"] = node_id
    elif village_id:
        query = {"$or": [{"village_id": village_id}, {"village_id": {"$exists": False}}]} if village_id == "VIL-001" else {"village_id": village_id}
    cursor = db["sensor_readings"].find(query).sort("timestamp", -1).limit(limit)
    async for document in cursor:
        document["id"] = str(document["_id"])
        if isinstance(document.get("timestamp"), datetime):
            document["timestamp"] = _ensure_utc(document["timestamp"])
        readings.append(document)
    return readings

@router.get("/latest", response_model=SensorReadingResponse)
async def get_latest_reading(village_id: Optional[str] = None, node_id: Optional[str] = None, db=Depends(get_database)):
    query = {}
    if node_id:
        query["node_id"] = node_id
    elif village_id:
        query = {"$or": [{"village_id": village_id}, {"village_id": {"$exists": False}}]} if village_id == "VIL-001" else {"village_id": village_id}
    document = await db["sensor_readings"].find_one(query, sort=[("timestamp", -1)])
    if document:
        document["id"] = str(document["_id"])
        if isinstance(document.get("timestamp"), datetime):
            document["timestamp"] = _ensure_utc(document["timestamp"])
        return document
    raise HTTPException(status_code=404, detail="No readings found")

@router.get("/export")
async def export_readings_csv(limit: int = 1000, db=Depends(get_database)):
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["id", "timestamp_utc", "timestamp_ist", "turbidity", "tds", "ph"])
    cursor = db["sensor_readings"].find().sort("timestamp", -1).limit(limit)
    async for doc in cursor:
        ts = doc.get("timestamp")
        if isinstance(ts, datetime):
            ts_utc = _ensure_utc(ts)
            utc_str = ts_utc.strftime("%Y-%m-%d %H:%M:%S")
            ist_str = ts_utc.astimezone(IST).strftime("%Y-%m-%d %H:%M:%S")
        else:
            utc_str = str(ts or "")
            ist_str = ""
        writer.writerow([str(doc.get("_id", "")), utc_str, ist_str, doc.get("turbidity", ""), doc.get("tds", ""), doc.get("ph", "")])
    return Response(
        content=output.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=sensor_readings_export.csv"},
    )
