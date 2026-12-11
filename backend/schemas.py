from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional

class SensorReadingBase(BaseModel):
    turbidity: float = Field(..., description="Turbidity reading or uncalibrated optical voltage")
    tds: float = Field(..., description="Total Dissolved Solids reading")
    ph: float = Field(..., description="pH level reading")
    tds_unit: Optional[str] = None
    tds_status: Optional[str] = None
    turbidity_unit: Optional[str] = None
    turbidity_status: Optional[str] = None
    firmware_version: Optional[str] = None
    raw_tds_mv: Optional[int] = None
    raw_turbidity_adc: Optional[float] = None
    village_id: Optional[str] = None
    node_id: Optional[str] = None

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
