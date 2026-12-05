from fastapi import APIRouter, HTTPException, Depends
from typing import List
from database import get_database
from schemas import SensorReadingCreate, SensorReadingResponse
from datetime import datetime
import datetime as dt

router = APIRouter()

@router.post("/", response_model=SensorReadingResponse, status_code=201)
async def create_reading(reading: SensorReadingCreate, db=Depends(get_database)):
    reading_dict = reading.dict()
    reading_dict["timestamp"] = datetime.utcnow()
    
    result = await db["sensor_readings"].insert_one(reading_dict)
    
    if not result.inserted_id:
        raise HTTPException(status_code=500, detail="Failed to insert reading")
    
    created_reading = await db["sensor_readings"].find_one({"_id": result.inserted_id})
    created_reading["id"] = str(created_reading["_id"])
    
    return created_reading

@router.get("/", response_model=List[SensorReadingResponse])
async def get_readings(limit: int = 100, db=Depends(get_database)):
    readings = []
    cursor = db["sensor_readings"].find().sort("timestamp", -1).limit(limit)
    async for document in cursor:
        document["id"] = str(document["_id"])
        readings.append(document)
    return readings

@router.get("/latest", response_model=SensorReadingResponse)
async def get_latest_reading(db=Depends(get_database)):
    document = await db["sensor_readings"].find_one(sort=[("timestamp", -1)])
    if document:
        document["id"] = str(document["_id"])
        return document
    raise HTTPException(status_code=404, detail="No readings found")
