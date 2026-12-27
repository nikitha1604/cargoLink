import uuid
from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import get_current_user, role_required
from app.core.exceptions import EntityNotFoundException, PermissionDeniedException
from app.models.booking import BookingStatus
from app.models.user import User, UserRole
from app.repositories.booking_repo import booking_repo
from app.schemas.booking import BookingRead, BookingStatusUpdate, HoldRequest
from app.services.booking_service import booking_service
from app.websocket.manager import ws_manager

from app.repositories.provider_repo import provider_repo

router = APIRouter(prefix="/bookings", tags=["Bookings"])


@router.post("/hold", response_model=BookingRead, status_code=status.HTTP_201_CREATED)
async def place_cargo_hold(
    data: HoldRequest,
    current_user: User = Depends(role_required([UserRole.TRADER, UserRole.PROVIDER, UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    """
    Trader or Co-loader places an exclusive 10-minute hold on cargo space.
    Guaranteed by pessimistic row-level locking (SELECT ... FOR UPDATE).
    """
    booking = await booking_service.create_hold(
        db=db,
        trader=current_user,
        data=data,
    )

    # Broadcast updated capacity to WebSocket subscribers of this container
    if booking.container:
        await ws_manager.broadcast_container_capacity(
            container_id=str(booking.container_id),
            available_cbm=booking.container.available_volume_cbm,
            available_kg=booking.container.available_weight_kg,
            version=booking.container.version,
        )

    return booking


@router.get("/my", response_model=List[BookingRead])
async def list_my_bookings(
    current_user: User = Depends(role_required([UserRole.TRADER, UserRole.PROVIDER, UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve all space reservations placed by the logged-in trader."""
    return await booking_repo.list_by_trader(db, current_user.id)


@router.get("/provider/mine", response_model=List[BookingRead])
async def list_provider_container_bookings(
    current_user: User = Depends(role_required([UserRole.PROVIDER])),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve all cargo bookings placed on containers listed by the current logistics provider."""
    profile = await provider_repo.get_by_user_id(db, current_user.id)
    if not profile:
        return []
    return await booking_repo.list_by_provider(db, profile.id)


@router.get("/{booking_id}", response_model=BookingRead)
async def get_booking_details(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve complete booking details and milestone history."""
    booking = await booking_repo.get_with_relations(db, booking_id)
    if not booking:
        raise EntityNotFoundException("Booking", booking_id)

    # Permission check: Users can only see their own bookings; Admins can see all
    if current_user.role != UserRole.ADMIN and booking.trader_id != current_user.id:
        is_container_provider = (
            booking.container
            and booking.container.provider
            and booking.container.provider.user_id == current_user.id
        )
        if not is_container_provider:
            raise PermissionDeniedException("You can only access your own bookings.")

    return booking


@router.post("/{booking_id}/confirm", response_model=BookingRead)
async def confirm_booking_manual(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Confirms booking (used in test sandbox mode or after payment)."""
    booking = await booking_service.confirm_booking(
        db=db,
        booking_id=booking_id,
        changed_by_user_id=current_user.id,
    )

    await ws_manager.broadcast_booking_status(
        booking_id=str(booking.id),
        status=BookingStatus.CONFIRMED.value,
        notes="Booking confirmed by trader.",
    )
    return booking


@router.post("/{booking_id}/status", response_model=BookingRead)
async def update_booking_milestone(
    booking_id: uuid.UUID,
    data: BookingStatusUpdate,
    current_user: User = Depends(role_required([UserRole.PROVIDER, UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    """
    Update cargo lifecycle milestone:
    CARGO_RECEIVED -> LOADED -> IN_TRANSIT -> ARRIVED -> DELIVERED
    """
    booking = await booking_repo.get_by_id(db, booking_id)
    if not booking:
        raise EntityNotFoundException("Booking", booking_id)

    updated = await booking_repo.update_status_with_audit(
        db=db,
        booking=booking,
        to_status=data.to_status,
        changed_by_user_id=current_user.id,
        notes=data.notes,
    )
    await db.commit()

    # Real-time WebSocket broadcast
    await ws_manager.broadcast_booking_status(
        booking_id=str(booking.id),
        status=data.to_status.value if hasattr(data.to_status, "value") else str(data.to_status),
        notes=data.notes,
    )

    return await booking_repo.get_with_relations(db, booking.id)


@router.post("/{booking_id}/cancel", response_model=BookingRead)
async def cancel_booking(
    booking_id: uuid.UUID,
    reason: str = "Cancelled by user",
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Cancel booking and immediately restore capacity back to container."""
    booking = await booking_service.cancel_booking(
        db=db,
        booking_id=booking_id,
        user=current_user,
        reason=reason,
    )

    if booking.container:
        await ws_manager.broadcast_container_capacity(
            container_id=str(booking.container_id),
            available_cbm=booking.container.available_volume_cbm,
            available_kg=booking.container.available_weight_kg,
            version=booking.container.version,
        )

    await ws_manager.broadcast_booking_status(
        booking_id=str(booking.id),
        status=BookingStatus.CANCELLED.value,
        notes=reason,
    )
    return booking
