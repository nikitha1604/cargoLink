import uuid
from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field
from app.models.payment import PaymentStatus


class RazorpayOrderCreate(BaseModel):
    booking_id: uuid.UUID


class RazorpayOrderResponse(BaseModel):
    order_id: str
    amount: float
    currency: str
    booking_id: uuid.UUID
    key_id: str
    booking_reference: str


class RazorpayPaymentVerify(BaseModel):
    booking_id: uuid.UUID
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class PaymentRead(BaseModel):
    id: uuid.UUID
    booking_id: uuid.UUID
    razorpay_order_id: str
    razorpay_payment_id: Optional[str] = None
    amount: float
    currency: str
    status: PaymentStatus
    idempotency_key: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
