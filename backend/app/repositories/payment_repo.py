import uuid
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.payment import Payment, PaymentStatus
from app.repositories.base import BaseRepository


class PaymentRepository(BaseRepository[Payment]):
    def __init__(self):
        super().__init__(Payment)

    async def get_by_order_id(self, db: AsyncSession, order_id: str) -> Optional[Payment]:
        result = await db.execute(select(Payment).where(Payment.razorpay_order_id == order_id))
        return result.scalar_one_or_none()

    async def get_by_payment_id(self, db: AsyncSession, payment_id: str) -> Optional[Payment]:
        result = await db.execute(select(Payment).where(Payment.razorpay_payment_id == payment_id))
        return result.scalar_one_or_none()

    async def get_by_idempotency_key(self, db: AsyncSession, key: str) -> Optional[Payment]:
        result = await db.execute(select(Payment).where(Payment.idempotency_key == key))
        return result.scalar_one_or_none()

    async def record_payment(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID,
        razorpay_order_id: str,
        amount: float,
        currency: str,
        idempotency_key: str,
    ) -> Payment:
        payment = Payment(
            booking_id=booking_id,
            razorpay_order_id=razorpay_order_id,
            amount=amount,
            currency=currency,
            status=PaymentStatus.PENDING,
            idempotency_key=idempotency_key,
        )
        db.add(payment)
        await db.flush()
        return payment


payment_repo = PaymentRepository()
