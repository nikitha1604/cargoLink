import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.exceptions import (
    CargoLinkException,
    EntityNotFoundException,
    HoldExpiredException,
    InsufficientCapacityException,
)
from app.models.booking import Booking, BookingStatus
from app.models.container import Container
from app.models.user import User
from app.repositories.booking_repo import booking_repo
from app.repositories.container_repo import container_repo
from app.schemas.booking import HoldRequest
from app.services.dynamic_pricing import dynamic_pricing_engine


class BookingService:
    async def create_hold(
        self,
        db: AsyncSession,
        trader: User,
        data: HoldRequest
    ) -> Booking:
        """
        Places a 10-minute hold on container space.
        Protected by pessimistic row locking (SELECT ... FOR UPDATE) inside an atomic transaction.
        """
        now = datetime.now(timezone.utc)

        # 1. Acquire exclusive lock on the target container
        container = await container_repo.lock_container(db, data.container_id)
        if not container:
            raise EntityNotFoundException("Container", data.container_id)

        # 2. Release any holds that expired on this container to free up capacity
        await container_repo.release_expired_holds_for_container(db, container, now)

        # Check container availability and cut-off date
        if container.status.value != "AVAILABLE":
            raise CargoLinkException(
                status_code=400,
                code="CONTAINER_UNAVAILABLE",
                message=f"Container {container.container_number} is not available for booking (Status: {container.status.value}).",
            )

        container_cutoff = container.cutoff_date if container.cutoff_date.tzinfo else container.cutoff_date.replace(tzinfo=timezone.utc)
        if container_cutoff <= now:
            raise CargoLinkException(
                status_code=400,
                code="CUTOFF_PASSED",
                message=f"Container {container.container_number} cargo cut-off date ({container.cutoff_date.strftime('%Y-%m-%d %H:%M')}) has passed. Booking is closed.",
            )

        # 3. Check cargo compatibility
        cargo_str = data.cargo_type.value if hasattr(data.cargo_type, "value") else str(data.cargo_type)
        if container.allowed_cargo_types and cargo_str not in container.allowed_cargo_types:
            raise CargoLinkException(
                status_code=400,
                code="CARGO_INCOMPATIBLE",
                message=f"Cargo type '{cargo_str}' is not permitted in container {container.container_number}.",
            )

        # 4. Check capacity limits
        if data.allocated_volume_cbm > container.available_volume_cbm:
            raise InsufficientCapacityException(
                f"Requested volume ({data.allocated_volume_cbm} CBM) exceeds available ({container.available_volume_cbm:.2f} CBM)."
            )
        if data.allocated_weight_kg > container.available_weight_kg:
            raise InsufficientCapacityException(
                f"Requested weight ({data.allocated_weight_kg} kg) exceeds available ({container.available_weight_kg:.2f} kg)."
            )

        # 5. Compute dynamic unit price
        unit_price = dynamic_pricing_engine.calculate_effective_price(container, now)
        total_amount = round(data.allocated_volume_cbm * unit_price, 2)

        # 6. Deduct capacity and increment version
        container.available_volume_cbm -= data.allocated_volume_cbm
        container.available_weight_kg -= data.allocated_weight_kg
        container.version += 1

        # 7. Generate reference and booking record
        ref = f"BK-{now.strftime('%Y%m')}-{uuid.uuid4().hex[:6].upper()}"
        hold_expiry = now + timedelta(minutes=settings.HOLD_DURATION_MINUTES)

        booking = Booking(
            booking_reference=ref,
            container_id=container.id,
            trader_id=trader.id,
            allocated_volume_cbm=data.allocated_volume_cbm,
            allocated_weight_kg=data.allocated_weight_kg,
            cargo_type=cargo_str,
            cargo_description=data.cargo_description,
            unit_price_per_cbm=unit_price,
            total_amount=total_amount,
            currency="INR",
            status=BookingStatus.HOLD_PENDING,
            hold_expires_at=hold_expiry,
        )
        db.add(booking)
        await db.flush()

        # Audit initial hold
        await booking_repo.update_status_with_audit(
            db=db,
            booking=booking,
            to_status=BookingStatus.HOLD_PENDING,
            changed_by_user_id=trader.id,
            notes=f"Hold created with 10-minute TTL expiring at {hold_expiry.isoformat()}",
        )

        await db.commit()
        # Return booking with loaded relations
        return await booking_repo.get_with_relations(db, booking.id)

    async def confirm_booking(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID,
        changed_by_user_id: uuid.UUID
    ) -> Booking:
        """Confirms a held booking after successful payment."""
        now = datetime.now(timezone.utc)

        booking = await booking_repo.get_by_id(db, booking_id)
        if not booking:
            raise EntityNotFoundException("Booking", booking_id)

        if booking.status == BookingStatus.CONFIRMED:
            return booking

        if booking.status != BookingStatus.HOLD_PENDING:
            raise CargoLinkException(
                status_code=400,
                code="INVALID_BOOKING_STATUS",
                message=f"Cannot confirm booking in status {booking.status}.",
            )

        if booking.hold_expires_at and booking.hold_expires_at < now:
            # Hold has expired
            booking.status = BookingStatus.HOLD_EXPIRED
            # Return capacity
            container = await container_repo.lock_container(db, booking.container_id)
            if container:
                container.available_volume_cbm += booking.allocated_volume_cbm
                container.available_weight_kg += booking.allocated_weight_kg
            await db.commit()
            raise HoldExpiredException("Payment completed after the 10-minute hold window expired.")

        # Transition to CONFIRMED
        await booking_repo.update_status_with_audit(
            db=db,
            booking=booking,
            to_status=BookingStatus.CONFIRMED,
            changed_by_user_id=changed_by_user_id,
            notes="Payment confirmed. Capacity officially booked.",
        )
        await db.commit()
        return await booking_repo.get_with_relations(db, booking.id)

    async def cancel_booking(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID,
        user: User,
        reason: Optional[str] = None
    ) -> Booking:
        """Cancels a booking and restores capacity to the container."""
        booking = await booking_repo.get_by_id(db, booking_id)
        if not booking:
            raise EntityNotFoundException("Booking", booking_id)

        if booking.status in [BookingStatus.CANCELLED, BookingStatus.DELIVERED]:
            raise CargoLinkException(
                status_code=400,
                code="CANNOT_CANCEL",
                message=f"Booking is already in status {booking.status}.",
            )

        container = await container_repo.lock_container(db, booking.container_id)
        if container and booking.status in [BookingStatus.HOLD_PENDING, BookingStatus.CONFIRMED]:
            container.available_volume_cbm += booking.allocated_volume_cbm
            container.available_weight_kg += booking.allocated_weight_kg

        await booking_repo.update_status_with_audit(
            db=db,
            booking=booking,
            to_status=BookingStatus.CANCELLED,
            changed_by_user_id=user.id,
            notes=reason or "Booking cancelled by user.",
        )
        await db.commit()
        return await booking_repo.get_with_relations(db, booking.id)


booking_service = BookingService()
