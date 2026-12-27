import enum
import uuid
from datetime import datetime
from typing import TYPE_CHECKING, List, Optional
from sqlalchemy import (
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Index,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base, TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.container import Container
    from app.models.user import User
    from app.models.payment import Payment
    from app.models.chat import ChatMessage


class BookingStatus(str, enum.Enum):
    HOLD_PENDING = "HOLD_PENDING"
    HOLD_EXPIRED = "HOLD_EXPIRED"
    CONFIRMED = "CONFIRMED"
    CARGO_RECEIVED = "CARGO_RECEIVED"
    LOADED = "LOADED"
    IN_TRANSIT = "IN_TRANSIT"
    ARRIVED = "ARRIVED"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"


class Booking(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "bookings"

    booking_reference: Mapped[str] = mapped_column(String(32), unique=True, index=True, nullable=False)
    container_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("containers.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )
    trader_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True
    )

    # Cargo space allocation
    allocated_volume_cbm: Mapped[float] = mapped_column(Float, nullable=False)
    allocated_weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    cargo_type: Mapped[str] = mapped_column(String(50), nullable=False)
    cargo_description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    # Financial details
    unit_price_per_cbm: Mapped[float] = mapped_column(Float, nullable=False)
    total_amount: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="INR", nullable=False)

    # Lifecycle & Hold TTL
    status: Mapped[BookingStatus] = mapped_column(
        Enum(BookingStatus, name="booking_status_enum", native_enum=False),
        default=BookingStatus.HOLD_PENDING,
        nullable=False,
        index=True
    )
    hold_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Relationships
    container: Mapped["Container"] = relationship("Container", back_populates="bookings")
    trader: Mapped["User"] = relationship("User", back_populates="bookings")
    payments: Mapped[List["Payment"]] = relationship("Payment", back_populates="booking")
    status_history: Mapped[List["BookingStatusHistory"]] = relationship(
        "BookingStatusHistory",
        back_populates="booking",
        cascade="all, delete-orphan",
        order_by="BookingStatusHistory.created_at"
    )
    chat_messages: Mapped[List["ChatMessage"]] = relationship(
        "ChatMessage",
        back_populates="booking",
        cascade="all, delete-orphan"
    )


class BookingStatusHistory(Base, UUIDMixin):
    __tablename__ = "booking_status_history"

    booking_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("bookings.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    from_status: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    to_status: Mapped[str] = mapped_column(String(30), nullable=False)
    changed_by_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False
    )
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=datetime.utcnow,
        nullable=False
    )

    # Relationships
    booking: Mapped["Booking"] = relationship("Booking", back_populates="status_history")
    changed_by_user: Mapped["User"] = relationship("User", back_populates="status_changes")
