import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field, model_validator
from app.models.container import CargoCategory, ContainerStatus, ContainerType
from app.schemas.port import PortRead


class ContainerBase(BaseModel):
    container_number: str = Field(..., max_length=50, description="ISO container identifier")
    container_type: ContainerType
    origin_port_id: uuid.UUID
    destination_port_id: uuid.UUID
    departure_date: datetime
    cutoff_date: datetime
    total_volume_cbm: float = Field(..., gt=0)
    total_weight_kg: float = Field(..., gt=0)
    base_price_per_cbm: float = Field(..., gt=0)
    min_booking_cbm: float = Field(default=1.0, gt=0)
    is_dynamic_pricing_enabled: bool = True
    allowed_cargo_types: List[CargoCategory] = Field(default_factory=lambda: [CargoCategory.GENERAL])

    @model_validator(mode="after")
    def validate_dates(self):
        from datetime import timezone
        now = datetime.now(timezone.utc)
        cutoff = self.cutoff_date if self.cutoff_date.tzinfo else self.cutoff_date.replace(tzinfo=timezone.utc)
        dep = self.departure_date if self.departure_date.tzinfo else self.departure_date.replace(tzinfo=timezone.utc)
        if cutoff <= now:
            raise ValueError("Container cargo cut-off date must be in the future.")
        if dep <= cutoff:
            raise ValueError("Vessel departure date must be strictly after the cargo cut-off date.")
        return self


class ContainerCreate(ContainerBase):
    pass


class ContainerRead(ContainerBase):
    id: uuid.UUID
    provider_id: uuid.UUID
    available_volume_cbm: float
    available_weight_kg: float
    current_effective_price_per_cbm: Optional[float] = None
    status: ContainerStatus
    version: int
    created_at: datetime
    updated_at: datetime
    origin_port: Optional[PortRead] = None
    destination_port: Optional[PortRead] = None
    provider_company_name: Optional[str] = None
    provider_trust_score: Optional[float] = None

    class Config:
        from_attributes = True


class ContainerFilter(BaseModel):
    origin_port_id: Optional[uuid.UUID] = None
    destination_port_id: Optional[uuid.UUID] = None
    min_volume_cbm: Optional[float] = None
    min_weight_kg: Optional[float] = None
    cargo_type: Optional[CargoCategory] = None
    ready_date: Optional[datetime] = None
    status: Optional[ContainerStatus] = ContainerStatus.AVAILABLE
