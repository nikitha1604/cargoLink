import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.booking import Booking, BookingStatus, BookingStatusHistory
from app.models.container import Container
from app.repositories.base import BaseRepository


class BookingRepository(BaseRepository[Booking]):
    def __init__(self):
        super().__init__(Booking)

    async def get_with_relations(self, db: AsyncSession, booking_id: uuid.UUID) -> Optional[Booking]:
        result = await db.execute(
            select(Booking)
            .where(Booking.id == booking_id)
            .options(
                selectinload(Booking.container).selectinload(Container.origin_port),
                selectinload(Booking.container).selectinload(Container.destination_port),
                selectinload(Booking.container).selectinload(Container.provider),
                selectinload(Booking.trader),
                selectinload(Booking.status_history),
            )
        )
        return result.scalar_one_or_none()

    async def get_by_reference(self, db: AsyncSession, reference: str) -> Optional[Booking]:
        result = await db.execute(
            select(Booking)
            .where(Booking.booking_reference == reference)
            .options(
                selectinload(Booking.container).selectinload(Container.origin_port),
                selectinload(Booking.container).selectinload(Container.destination_port),
                selectinload(Booking.status_history),
            )
        )
        return result.scalar_one_or_none()

    async def list_by_trader(
        self,
        db: AsyncSession,
        trader_id: uuid.UUID,
        limit: int = 50,
        offset: int = 0
    ) -> List[Booking]:
        result = await db.execute(
            select(Booking)
            .where(Booking.trader_id == trader_id)
            .options(
                selectinload(Booking.container).selectinload(Container.origin_port),
                selectinload(Booking.container).selectinload(Container.destination_port),
                selectinload(Booking.status_history),
            )
            .order_by(Booking.created_at.desc())
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    async def list_by_container(
        self,
        db: AsyncSession,
        container_id: uuid.UUID
    ) -> List[Booking]:
        result = await db.execute(
            select(Booking)
            .where(Booking.container_id == container_id)
            .options(
                selectinload(Booking.trader),
                selectinload(Booking.status_history),
            )
            .order_by(Booking.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_by_provider(
        self,
        db: AsyncSession,
        provider_id: uuid.UUID
    ) -> List[Booking]:
        result = await db.execute(
            select(Booking)
            .join(Container, Booking.container_id == Container.id)
            .where(Container.provider_id == provider_id)
            .options(
                selectinload(Booking.container).selectinload(Container.origin_port),
                selectinload(Booking.container).selectinload(Container.destination_port),
                selectinload(Booking.container).selectinload(Container.provider),
                selectinload(Booking.trader),
                selectinload(Booking.status_history),
            )
            .order_by(Booking.created_at.desc())
        )
        return list(result.scalars().all())

    async def update_status_with_audit(
        self,
        db: AsyncSession,
        booking: Booking,
        to_status: BookingStatus,
        changed_by_user_id: uuid.UUID,
        notes: Optional[str] = None
    ) -> Booking:
        from_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
        booking.status = to_status

        # If confirmed, set confirmed_at timestamp
        if to_status == BookingStatus.CONFIRMED:
            booking.confirmed_at = datetime.now(timezone.utc)

        # Audit log entry
        audit_entry = BookingStatusHistory(
            booking_id=booking.id,
            from_status=from_status,
            to_status=to_status.value if hasattr(to_status, "value") else str(to_status),
            changed_by_user_id=changed_by_user_id,
            notes=notes,
            created_at=datetime.now(timezone.utc),
        )
        db.add(audit_entry)
        await db.flush()
        return booking

    async def get_all_expired_holds(
        self,
        db: AsyncSession,
        now: Optional[datetime] = None
    ) -> List[Booking]:
        if now is None:
            now = datetime.now(timezone.utc)

        result = await db.execute(
            select(Booking)
            .where(
                and_(
                    Booking.status == BookingStatus.HOLD_PENDING,
                    Booking.hold_expires_at < now,
                )
            )
            .with_for_update()
        )
        return list(result.scalars().all())


booking_repo = BookingRepository()
