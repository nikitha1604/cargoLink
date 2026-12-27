import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class PortBase(BaseModel):
    code: str = Field(..., min_length=5, max_length=10, description="UN/LOCODE e.g. INNSA, SGSIN")
    name: str = Field(..., max_length=150)
    country: str = Field(..., max_length=100)
    latitude: float = Field(..., ge=-90.0, le=90.0)
    longitude: float = Field(..., ge=-180.0, le=180.0)


class PortCreate(PortBase):
    pass


class PortRead(PortBase):
    id: uuid.UUID
    created_at: datetime

    class Config:
        from_attributes = True
