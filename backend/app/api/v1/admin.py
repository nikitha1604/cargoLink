import uuid
from typing import Any, Dict, List
from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import role_required
from app.models.booking import Booking, BookingStatus
from app.models.container import Container, ContainerStatus
from app.models.provider import ProviderProfile, VerificationStatus
from app.models.user import User, UserRole
from app.repositories.provider_repo import provider_repo
from app.schemas.provider import ProviderProfileRead, ProviderVerificationAction
from app.services.provider_service import provider_service

router = APIRouter(prefix="/admin", tags=["Admin Portal"])


@router.get("/providers/pending", response_model=List[ProviderProfileRead])
async def list_pending_providers(
    current_user: User = Depends(role_required([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    """Admin reviews KYC applications awaiting verification."""
    return await provider_repo.list_by_verification_status(db, VerificationStatus.PENDING)


@router.post("/providers/{profile_id}/verify", response_model=ProviderProfileRead)
async def verify_provider_application(
    profile_id: uuid.UUID,
    data: ProviderVerificationAction,
    current_user: User = Depends(role_required([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    """Admin approves or rejects a logistics provider with review notes."""
    profile = await provider_service.verify_provider(
        db=db,
        provider_profile_id=profile_id,
        new_status=data.status,
        notes=data.verification_notes,
    )
    await db.commit()
    return profile


@router.get("/stats")
async def get_platform_analytics(
    current_user: User = Depends(role_required([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
) -> Dict[str, Any]:
    """Admin analytics dashboard: totals for containers, bookings, revenue, and users."""
    total_users = await db.scalar(select(func.count(User.id)))
    total_containers = await db.scalar(select(func.count(Container.id)))
    active_containers = await db.scalar(
        select(func.count(Container.id)).where(Container.status == ContainerStatus.AVAILABLE)
    )
    total_bookings = await db.scalar(select(func.count(Booking.id)))
    confirmed_bookings = await db.scalar(
        select(func.count(Booking.id)).where(Booking.status == BookingStatus.CONFIRMED)
    )
    total_revenue = await db.scalar(
        select(func.coalesce(func.sum(Booking.total_amount), 0.0)).where(
            Booking.status == BookingStatus.CONFIRMED
        )
    )

    return {
        "total_users": total_users or 0,
        "total_containers": total_containers or 0,
        "active_containers": active_containers or 0,
        "total_bookings": total_bookings or 0,
        "confirmed_bookings": confirmed_bookings or 0,
        "total_revenue_inr": round(float(total_revenue or 0.0), 2),
    }
