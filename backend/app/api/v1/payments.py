from fastapi import APIRouter, Depends, Header, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.booking import BookingRead
from app.schemas.payment import RazorpayOrderCreate, RazorpayOrderResponse, RazorpayPaymentVerify
from app.services.payment_service import payment_service

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/create-order", response_model=RazorpayOrderResponse)
async def create_payment_order(
    data: RazorpayOrderCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate Razorpay sandbox order for held booking."""
    return await payment_service.create_razorpay_order(db, data.booking_id)


@router.post("/verify", response_model=BookingRead)
async def verify_payment(
    data: RazorpayPaymentVerify,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Verify cryptographic payment signature and confirm booking."""
    return await payment_service.process_payment_verification(
        db=db,
        booking_id=data.booking_id,
        order_id=data.razorpay_order_id,
        payment_id=data.razorpay_payment_id,
        signature=data.razorpay_signature,
        user_id=current_user.id,
    )


@router.post("/webhook")
async def razorpay_webhook(
    request: Request,
    x_razorpay_signature: str = Header(default=""),
    db: AsyncSession = Depends(get_db),
):
    """
    Idempotent server-to-server Razorpay webhook listener.
    Locks on unique payment ID and idempotency hash.
    """
    raw_body = await request.body()
    result = await payment_service.process_webhook(
        db=db,
        raw_body=raw_body,
        signature=x_razorpay_signature,
    )
    return result
