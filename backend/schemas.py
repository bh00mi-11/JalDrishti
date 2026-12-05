from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional

class SensorReadingBase(BaseModel):
    turbidity: float = Field(..., description="Turbidity reading")
    tds: float = Field(..., description="Total Dissolved Solids reading")
    ph: float = Field(..., description="pH level reading")

class SensorReadingCreate(SensorReadingBase):
    pass

class SensorReadingResponse(SensorReadingBase):
    id: str
    timestamp: datetime

    class Config:
        populate_by_name = True

class AlertDispatchRequest(BaseModel):
    village: str
    turbidity: float
    tds: float
    ph: float
    status: str
    is_visual_verification: Optional[bool] = False
    visual_class: Optional[str] = None
    verification_reason: Optional[str] = None
