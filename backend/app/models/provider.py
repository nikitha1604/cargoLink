import enum
import uuid
from datetime import datetime, timezone
from typing import TYPE_CHECKING, List, Optional
from sqlalchemy import DateTime, Enum, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.models.base import Base, TimestampMixin, UUIDMixin

if TYPE_CHECKING:
    from app.models.user import User
    from app.models.container import Container


class VerificationStatus(str, enum.Enum):
    PENDING = "PENDING"
    VERIFIED = "VERIFIED"
    REJECTED = "REJECTED"


class DocumentType(str, enum.Enum):
    BUSINESS_REGISTRATION = "BUSINESS_REGISTRATION"
    FREIGHT_LICENSE = "FREIGHT_LICENSE"
    INSURANCE = "INSURANCE"
    ID_PROOF = "ID_PROOF"


class ProviderProfile(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "provider_profiles"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )
    company_name: Mapped[str] = mapped_column(String(255), nullable=False)
    registration_number: Mapped[str] = mapped_column(String(100), nullable=False)
    tax_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    verification_status: Mapped[VerificationStatus] = mapped_column(
        Enum(VerificationStatus, name="verification_status_enum", native_enum=False),
        default=VerificationStatus.PENDING,
        nullable=False,
        index=True
    )
    verification_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    total_bookings_completed: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_cancellations: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    trust_score: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)

    # Relationships
    user: Mapped["User"] = relationship("User", back_populates="provider_profile")
    documents: Mapped[List["ProviderDocument"]] = relationship(
        "ProviderDocument",
        back_populates="provider",
        cascade="all, delete-orphan"
    )
    containers: Mapped[List["Container"]] = relationship(
        "Container",
        back_populates="provider"
    )


class ProviderDocument(Base, UUIDMixin):
    __tablename__ = "provider_documents"

    provider_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("provider_profiles.id", ondelete="CASCADE"),
        nullable=False
    )
    document_type: Mapped[DocumentType] = mapped_column(
        Enum(DocumentType, name="document_type_enum", native_enum=False),
        nullable=False
    )
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    file_path: Mapped[str] = mapped_column(String(500), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        nullable=False
    )

    # Relationships
    provider: Mapped["ProviderProfile"] = relationship("ProviderProfile", back_populates="documents")
