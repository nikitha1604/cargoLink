import uuid
from datetime import datetime, timezone
from typing import List, Optional
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.booking import Booking, BookingStatus
from app.models.container import CargoCategory, Container, ContainerStatus
from app.repositories.base import BaseRepository


class ContainerRepository(BaseRepository[Container]):
    def __init__(self):
        super().__init__(Container)

    async def get_with_details(self, db: AsyncSession, container_id: uuid.UUID) -> Optional[Container]:
        """Fetch container with ports and provider details."""
        result = await db.execute(
            select(Container)
            .where(Container.id == container_id)
            .options(
                selectinload(Container.origin_port),
                selectinload(Container.destination_port),
                selectinload(Container.provider),
            )
        )
        return result.scalar_one_or_none()

    async def lock_container(self, db: AsyncSession, container_id: uuid.UUID) -> Optional[Container]:
        """
        Pessimistic row lock: SELECT ... FOR UPDATE.
        Blocks concurrent holds or booking confirmations on this container.
        """
        result = await db.execute(
            select(Container)
            .where(Container.id == container_id)
            .with_for_update()
        )
        return result.scalar_one_or_none()

    async def release_expired_holds_for_container(
        self,
        db: AsyncSession,
        container: Container,
        now: Optional[datetime] = None
    ) -> int:
        """
        Lazy evaluation: releases any holds that exceeded their 10-min TTL
        and credits available CBM and weight back to the container.
        """
        if now is None:
            now = datetime.now(timezone.utc)

        result = await db.execute(
            select(Booking)
            .where(
                and_(
                    Booking.container_id == container.id,
                    Booking.status == BookingStatus.HOLD_PENDING,
                    Booking.hold_expires_at < now,
                )
            )
            .with_for_update()
        )
        expired_holds = list(result.scalars().all())

        released_count = len(expired_holds)
        for hold in expired_holds:
            hold.status = BookingStatus.HOLD_EXPIRED
            container.available_volume_cbm += hold.allocated_volume_cbm
            container.available_weight_kg += hold.allocated_weight_kg

        if released_count > 0:
            await db.flush()

        return released_count

    async def search_available(
        self,
        db: AsyncSession,
        origin_port_id: Optional[uuid.UUID] = None,
        destination_port_id: Optional[uuid.UUID] = None,
        min_volume_cbm: Optional[float] = None,
        min_weight_kg: Optional[float] = None,
        cargo_type: Optional[CargoCategory] = None,
        ready_date: Optional[datetime] = None,
    ) -> List[Container]:
        """Search available containers matching route and capacity constraints."""
        now = datetime.now(timezone.utc)
        query = (
            select(Container)
            .where(Container.status == ContainerStatus.AVAILABLE)
            .where(Container.cutoff_date > now)
            .options(
                selectinload(Container.origin_port),
                selectinload(Container.destination_port),
                selectinload(Container.provider),
            )
        )

        if origin_port_id:
            query = query.where(Container.origin_port_id == origin_port_id)
        if destination_port_id:
            query = query.where(Container.destination_port_id == destination_port_id)
        if min_volume_cbm:
            query = query.where(Container.available_volume_cbm >= min_volume_cbm)
        if min_weight_kg:
            query = query.where(Container.available_weight_kg >= min_weight_kg)
        if ready_date:
            # Container cutoff date must be after shipment ready date
            query = query.where(Container.cutoff_date >= ready_date)

        result = await db.execute(query.order_by(Container.departure_date.asc()))
        containers = list(result.scalars().all())

        # Filter by allowed cargo categories in Python
        if cargo_type:
            cargo_str = cargo_type.value if hasattr(cargo_type, "value") else str(cargo_type)
            containers = [
                c for c in containers
                if not c.allowed_cargo_types or cargo_str in c.allowed_cargo_types
            ]

        return containers

    async def list_by_provider(
        self,
        db: AsyncSession,
        provider_id: uuid.UUID
    ) -> List[Container]:
        result = await db.execute(
            select(Container)
            .where(Container.provider_id == provider_id)
            .options(
                selectinload(Container.origin_port),
                selectinload(Container.destination_port),
            )
            .order_by(Container.created_at.desc())
        )
        return list(result.scalars().all())


container_repo = ContainerRepository()
