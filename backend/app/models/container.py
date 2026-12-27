import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING, List
from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    JSON,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base, TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.provider import ProviderProfile
    from app.models.port import Port
    from app.models.booking import Booking


class ContainerType(str, enum.Enum):
    TYPE_20FT_STANDARD = "20FT_STANDARD"
    TYPE_40FT_STANDARD = "40FT_STANDARD"
    TYPE_40FT_HC = "40FT_HC"
    TYPE_20FT_REEFER = "20FT_REEFER"
    TYPE_40FT_REEFER = "40FT_REEFER"


class ContainerStatus(str, enum.Enum):
    AVAILABLE = "AVAILABLE"
    LOCKED = "LOCKED"
    DEPARTED = "DEPARTED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class CargoCategory(str, enum.Enum):
    GENERAL = "GENERAL"
    HAZARDOUS = "HAZARDOUS"
    FOOD_GRADE = "FOOD_GRADE"
    REFRIGERATED = "REFRIGERATED"
    FRAGILE = "FRAGILE"
    LIQUIDS = "LIQUIDS"


class Container(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "containers"

    provider_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("provider_profiles.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )
    container_number: Mapped[str] = mapped_column(String(50), nullable=False)
    container_type: Mapped[ContainerType] = mapped_column(
        Enum(ContainerType, name="container_type_enum", native_enum=False),
        nullable=False
    )
    origin_port_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ports.id"),
        nullable=False
    )
    destination_port_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ports.id"),
        nullable=False
    )
    departure_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    cutoff_date: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    # Dimensional & Weight Limits
    total_volume_cbm: Mapped[float] = mapped_column(Float, nullable=False)
    total_weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    available_volume_cbm: Mapped[float] = mapped_column(Float, nullable=False)
    available_weight_kg: Mapped[float] = mapped_column(Float, nullable=False)

    # Pricing
    base_price_per_cbm: Mapped[float] = mapped_column(Float, nullable=False)
    min_booking_cbm: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    is_dynamic_pricing_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    # Restrictions & Compatibility (stored as JSON list of category strings)
    allowed_cargo_types: Mapped[list] = mapped_column(JSON, nullable=False, default=list)

    # Lifecycle & Optimistic Locking
    status: Mapped[ContainerStatus] = mapped_column(
        Enum(ContainerStatus, name="container_status_enum", native_enum=False),
        default=ContainerStatus.AVAILABLE,
        nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)

    # Relationships
    provider: Mapped["ProviderProfile"] = relationship("ProviderProfile", back_populates="containers")
    origin_port: Mapped["Port"] = relationship("Port", foreign_keys=[origin_port_id], back_populates="origin_containers")
    destination_port: Mapped["Port"] = relationship("Port", foreign_keys=[destination_port_id], back_populates="destination_containers")
    bookings: Mapped[List["Booking"]] = relationship("Booking", back_populates="container")

    __table_args__ = (
        CheckConstraint("available_volume_cbm >= 0", name="chk_container_avail_volume_positive"),
        CheckConstraint("available_weight_kg >= 0", name="chk_container_avail_weight_positive"),
        CheckConstraint("cutoff_date < departure_date", name="chk_container_cutoff_before_departure"),
        Index("idx_containers_route_status", "origin_port_id", "destination_port_id", "cutoff_date", "status"),
    )
