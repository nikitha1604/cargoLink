import hashlib
import hmac
import json
import uuid
from typing import Any, Dict, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.exceptions import CargoLinkException, EntityNotFoundException
from app.models.booking import Booking, BookingStatus
from app.models.payment import Payment, PaymentStatus
from app.repositories.booking_repo import booking_repo
from app.repositories.payment_repo import payment_repo
from app.schemas.payment import RazorpayOrderResponse
from app.services.booking_service import booking_service


class PaymentService:
    @staticmethod
    def generate_idempotency_key(order_id: str, payment_id: str) -> str:
        raw = f"{order_id}:{payment_id}"
        return hashlib.sha256(raw.encode("utf-8")).hexdigest()

    async def create_razorpay_order(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID
    ) -> RazorpayOrderResponse:
        booking = await booking_repo.get_by_id(db, booking_id)
        if not booking:
            raise EntityNotFoundException("Booking", booking_id)

        if booking.status != BookingStatus.HOLD_PENDING:
            raise CargoLinkException(
                status_code=400,
                code="INVALID_BOOKING_STATUS",
                message=f"Cannot pay for booking with status {booking.status}.",
            )

        # Generate realistic Razorpay sandbox order id
        order_id = f"order_{uuid.uuid4().hex[:14]}"
        idempotency_key = f"init_{order_id}"

        # Record payment entry
        await payment_repo.record_payment(
            db=db,
            booking_id=booking.id,
            razorpay_order_id=order_id,
            amount=booking.total_amount,
            currency=booking.currency,
            idempotency_key=idempotency_key,
        )
        await db.commit()

        return RazorpayOrderResponse(
            order_id=order_id,
            amount=booking.total_amount,
            currency=booking.currency,
            booking_id=booking.id,
            key_id=settings.RAZORPAY_KEY_ID,
            booking_reference=booking.booking_reference,
        )

    def verify_signature(
        self,
        order_id: str,
        payment_id: str,
        signature: str
    ) -> bool:
        """Verify Razorpay payment signature via HMAC-SHA256."""
        # Allow sandbox simulation if using test placeholders
        if settings.RAZORPAY_KEY_SECRET == "rzp_test_secret_placeholder":
            return True

        msg = f"{order_id}|{payment_id}"
        generated = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            msg.encode("utf-8"),
            hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(generated, signature)

    async def process_payment_verification(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID,
        order_id: str,
        payment_id: str,
        signature: str,
        user_id: uuid.UUID
    ) -> Booking:
        payment = await payment_repo.get_by_order_id(db, order_id)
        if not payment:
            raise EntityNotFoundException("Payment", order_id)

        if not self.verify_signature(order_id, payment_id, signature):
            payment.status = PaymentStatus.FAILED
            await db.commit()
            raise CargoLinkException(
                status_code=400,
                code="PAYMENT_VERIFICATION_FAILED",
                message="Cryptographic payment signature mismatch.",
            )

        # Idempotency check: if already SUCCESS, return booking directly
        if payment.status == PaymentStatus.SUCCESS:
            return await booking_repo.get_with_relations(db, booking_id)

        existing_by_pid = await payment_repo.get_by_payment_id(db, payment_id)
        if existing_by_pid and existing_by_pid.id != payment.id:
            raise CargoLinkException(
                status_code=400,
                code="DUPLICATE_PAYMENT_ID",
                message=f"Payment ID {payment_id} has already been applied to another order.",
            )

        # Update payment record
        payment.razorpay_payment_id = payment_id
        payment.razorpay_signature = signature
        payment.status = PaymentStatus.SUCCESS
        payment.idempotency_key = self.generate_idempotency_key(order_id, payment_id)

        # Confirm booking
        confirmed_booking = await booking_service.confirm_booking(
            db=db,
            booking_id=booking_id,
            changed_by_user_id=user_id,
        )
        await db.commit()
        return confirmed_booking

    async def process_webhook(
        self,
        db: AsyncSession,
        raw_body: bytes,
        signature: str
    ) -> Dict[str, Any]:
        """
        Handle Razorpay server-to-server webhook callback idempotently.
        """
        if settings.RAZORPAY_WEBHOOK_SECRET != "rzp_webhook_secret_placeholder":
            expected_sig = hmac.new(
                settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
                raw_body,
                hashlib.sha256
            ).hexdigest()
            if not hmac.compare_digest(expected_sig, signature):
                raise CargoLinkException(
                    status_code=400,
                    code="INVALID_WEBHOOK_SIGNATURE",
                    message="Webhook signature does not match secret.",
                )

        payload = json.loads(raw_body.decode("utf-8"))
        event = payload.get("event")

        if event in ["payment.captured", "order.paid"]:
            payment_entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
            order_id = payment_entity.get("order_id")
            payment_id = payment_entity.get("id")

            if not order_id or not payment_id:
                return {"status": "ignored", "reason": "missing order or payment id"}

            idempotency_key = self.generate_idempotency_key(order_id, payment_id)

            # Check if this webhook was already processed
            existing_payment = await payment_repo.get_by_idempotency_key(db, idempotency_key)
            if existing_payment and existing_payment.status == PaymentStatus.SUCCESS:
                return {"status": "duplicate", "message": "Already processed successfully."}

            payment = await payment_repo.get_by_order_id(db, order_id)
            if payment:
                payment.razorpay_payment_id = payment_id
                payment.status = PaymentStatus.SUCCESS
                payment.idempotency_key = idempotency_key
                payment.webhook_payload = payload

                # Confirm booking
                booking = await booking_repo.get_by_id(db, payment.booking_id)
                if booking and booking.status == BookingStatus.HOLD_PENDING:
                    await booking_service.confirm_booking(
                        db=db,
                        booking_id=booking.id,
                        changed_by_user_id=booking.trader_id,
                    )
                await db.commit()
                return {"status": "success", "booking_id": str(payment.booking_id)}

        return {"status": "received", "event": event}


payment_service = PaymentService()
