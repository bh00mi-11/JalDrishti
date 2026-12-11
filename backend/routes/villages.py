from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timezone
from database import get_database
from auth import require_roles

router = APIRouter()

class VillageCreate(BaseModel):
    name: str = Field(..., min_length=2)
    location: str = Field(..., min_length=2)
    water_source: str = Field(..., min_length=2)
    responsible_officer: str = Field("Village Water Officer", min_length=2)
    officer_username: Optional[str] = None
    officer_whatsapp: Optional[str] = None
    supervisor_username: Optional[str] = None
    supervisor_whatsapp: Optional[str] = None
    lat: float = Field(18.5204)
    lng: float = Field(73.8567)
    population: int = Field(1000, ge=1)

class VillageAssignmentUpdate(BaseModel):
    officer_username: Optional[str] = None
    officer_whatsapp: Optional[str] = None
    supervisor_username: Optional[str] = None
    supervisor_whatsapp: Optional[str] = None

@router.get("/")
async def list_villages(db=Depends(get_database)):
    cursor = db["villages"].find().sort("created_at", -1)
    items = []
    async for doc in cursor:
        doc["mongo_id"] = str(doc.pop("_id"))
        if isinstance(doc.get("created_at"), datetime):
            doc["created_at"] = doc["created_at"].isoformat()
        items.append(doc)
    return items

@router.post("/", status_code=201)
async def create_village(
    payload: VillageCreate,
    db=Depends(get_database),
    user: dict = Depends(require_roles("officer", "supervisor", "admin")),
):
    role = user["role"]

    count = await db["villages"].count_documents({})
    village_id = f"VIL-{100 + count + 1}"
    node_id = f"NODE-{100 + count + 1}"
    if await db["villages"].find_one({"$or": [{"id": village_id}, {"node_id": node_id}, {"name": payload.name}]}):
        raise HTTPException(status_code=409, detail="Village with this name or ID already exists.")
    doc = {
        "id": village_id,
        "node_id": node_id,
        "data_source": "PHYSICAL",
        "name": payload.name,
        "location": payload.location,
        "waterSource": payload.water_source,
        "responsible_officer": payload.responsible_officer,
        "officer_username": payload.officer_username,
        "officer_whatsapp": payload.officer_whatsapp,
        "supervisor_username": payload.supervisor_username,
        "supervisor_whatsapp": payload.supervisor_whatsapp,
        "coords": {"lat": payload.lat, "lng": payload.lng},
        "population": payload.population,
        "created_by_role": role,
        "created_at": datetime.now(timezone.utc),
    }
    res = await db["villages"].insert_one(doc)
    doc["mongo_id"] = str(res.inserted_id)
    doc.pop("_id", None)
    doc["created_at"] = doc["created_at"].isoformat()
    return doc

@router.patch("/{village_id}/assignments")
async def update_village_assignments(
    village_id: str,
    payload: VillageAssignmentUpdate,
    db=Depends(get_database),
    user: dict = Depends(require_roles("admin")),
):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No assignment fields provided.")
    res = await db["villages"].update_one({"id": village_id}, {"$set": updates})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Village not found.")
    return {"status": "updated", "village_id": village_id, **updates}
