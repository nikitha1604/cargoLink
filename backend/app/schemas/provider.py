import uuid
from datetime import datetime
from typing import List, Optional
from pydantic import BaseModel, Field
from app.models.provider import DocumentType, VerificationStatus


class ProviderDocumentRead(BaseModel):
    id: uuid.UUID
    provider_id: uuid.UUID
    document_type: DocumentType
    file_name: str
    file_path: str
    file_size_bytes: int
    mime_type: str
    uploaded_at: datetime

    class Config:
        from_attributes = True


class ProviderProfileBase(BaseModel):
    company_name: str
    registration_number: str
    tax_id: Optional[str] = None


class ProviderProfileRead(ProviderProfileBase):
    id: uuid.UUID
    user_id: uuid.UUID
    verification_status: VerificationStatus
    verification_notes: Optional[str] = None
    total_bookings_completed: int
    total_cancellations: int
    trust_score: float
    documents: List[ProviderDocumentRead] = []
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProviderProfileUpdate(BaseModel):
    company_name: Optional[str] = None
    tax_id: Optional[str] = None


class ProviderVerificationAction(BaseModel):
    status: VerificationStatus = Field(..., description="VERIFIED or REJECTED")
    verification_notes: Optional[str] = Field(None, description="Notes or rejection rationale")
