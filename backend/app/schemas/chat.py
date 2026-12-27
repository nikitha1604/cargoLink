import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field


class ChatMessageCreate(BaseModel):
    message_text: str = Field(..., min_length=1, max_length=2000)
    attachment_url: Optional[str] = None


class ChatMessageRead(BaseModel):
    id: uuid.UUID
    booking_id: uuid.UUID
    sender_id: uuid.UUID
    sender_name: Optional[str] = None
    sender_role: Optional[str] = None
    message_text: str
    attachment_url: Optional[str] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True
