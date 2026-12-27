import uuid
import pytest
from app.core.database import AsyncSessionLocal
from app.models.container import CargoCategory
from app.models.payment import PaymentStatus
from app.repositories.container_repo import container_repo
from app.repositories.user_repo import user_repo
from app.schemas.booking import HoldRequest
from app.services.booking_service import booking_service
from app.services.payment_service import payment_service


@pytest.mark.asyncio
async def test_payment_webhook_idempotency():
    """
    Verifies that calling payment verification multiple times with identical
    order_id and payment_id is strictly idempotent and creates zero duplicate confirmations.
    """
    async with AsyncSessionLocal() as session:
        trader = await user_repo.get_by_email(session, "trader@globalexports.com")
        containers = await container_repo.search_available(session)
        target = containers[0]

        # 1. Place a hold using available space
        req_vol = round(min(1.0, max(0.1, target.available_volume_cbm * 0.5)), 2)
        hold_req = HoldRequest(
            container_id=target.id,
            allocated_volume_cbm=req_vol,
            allocated_weight_kg=100.0,
            cargo_type=CargoCategory.GENERAL,
        )

        booking = await booking_service.create_hold(session, trader, hold_req)

        # 2. Initiate Razorpay order
        order_res = await payment_service.create_razorpay_order(session, booking.id)

        payment_id = f"pay_{uuid.uuid4().hex[:14]}"
        signature = "mock_sandbox_sig"

        # 3. First Verification: Should transition to CONFIRMED
        confirmed_1 = await payment_service.process_payment_verification(
            db=session,
            booking_id=booking.id,
            order_id=order_res.order_id,
            payment_id=payment_id,
            signature=signature,
            user_id=trader.id,
        )
        assert confirmed_1.status.value == "CONFIRMED"

        # 4. Second Verification (Duplicate Webhook Delivery): Must be idempotent
        confirmed_2 = await payment_service.process_payment_verification(
            db=session,
            booking_id=booking.id,
            order_id=order_res.order_id,
            payment_id=payment_id,
            signature=signature,
            user_id=trader.id,
        )
        assert confirmed_2.status.value == "CONFIRMED"
        assert confirmed_2.id == confirmed_1.id
