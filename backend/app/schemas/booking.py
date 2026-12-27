import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from app.models.booking import BookingStatus
from app.models.container import CargoCategory
from app.schemas.container import ContainerRead


class HoldRequest(BaseModel):
    container_id: uuid.UUID
    allocated_volume_cbm: float = Field(..., gt=0, description="Volume requested in CBM")
    allocated_weight_kg: float = Field(..., gt=0, description="Weight requested in kg")
    cargo_type: CargoCategory
    cargo_description: Optional[str] = Field(None, max_length=500)


class BookingStatusHistoryRead(BaseModel):
    id: uuid.UUID
    from_status: Optional[str] = None
    to_status: str
    changed_by_user_id: uuid.UUID
    notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class BookingRead(BaseModel):
    id: uuid.UUID
    booking_reference: str
    container_id: uuid.UUID
    trader_id: uuid.UUID
    allocated_volume_cbm: float
    allocated_weight_kg: float
    cargo_type: str
    cargo_description: Optional[str] = None
    unit_price_per_cbm: float
    total_amount: float
    currency: str
    status: BookingStatus
    hold_expires_at: Optional[datetime] = None
    confirmed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    container: Optional[ContainerRead] = None
    status_history: List[BookingStatusHistoryRead] = []

    class Config:
        from_attributes = True


class BookingStatusUpdate(BaseModel):
    to_status: BookingStatus
    notes: Optional[str] = Field(None, max_length=500)
