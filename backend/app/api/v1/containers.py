import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import get_current_user, role_required
from app.core.exceptions import CargoLinkException, EntityNotFoundException
from app.models.container import CargoCategory, Container, ContainerStatus
from app.models.provider import VerificationStatus
from app.models.user import User, UserRole
from app.repositories.container_repo import container_repo
from app.repositories.provider_repo import provider_repo
from app.schemas.container import ContainerCreate, ContainerRead
from app.services.dynamic_pricing import dynamic_pricing_engine

router = APIRouter(prefix="/containers", tags=["Containers"])


def enrich_container_read(c: Container) -> ContainerRead:
    effective_price = dynamic_pricing_engine.calculate_effective_price(c)
    return ContainerRead(
        id=c.id,
        provider_id=c.provider_id,
        container_number=c.container_number,
        container_type=c.container_type,
        origin_port_id=c.origin_port_id,
        destination_port_id=c.destination_port_id,
        departure_date=c.departure_date,
        cutoff_date=c.cutoff_date,
        total_volume_cbm=c.total_volume_cbm,
        total_weight_kg=c.total_weight_kg,
        available_volume_cbm=c.available_volume_cbm,
        available_weight_kg=c.available_weight_kg,
        base_price_per_cbm=c.base_price_per_cbm,
        current_effective_price_per_cbm=effective_price,
        min_booking_cbm=c.min_booking_cbm,
        is_dynamic_pricing_enabled=c.is_dynamic_pricing_enabled,
        allowed_cargo_types=c.allowed_cargo_types,
        status=c.status,
        version=c.version,
        created_at=c.created_at,
        updated_at=c.updated_at,
        origin_port=c.origin_port,
        destination_port=c.destination_port,
        provider_company_name=c.provider.company_name if c.provider else None,
        provider_trust_score=c.provider.trust_score if c.provider else None,
    )


@router.get("", response_model=List[ContainerRead])
async def search_containers(
    origin_port_id: Optional[uuid.UUID] = Query(None),
    destination_port_id: Optional[uuid.UUID] = Query(None),
    min_volume_cbm: Optional[float] = Query(None, gt=0),
    min_weight_kg: Optional[float] = Query(None, gt=0),
    cargo_type: Optional[CargoCategory] = Query(None),
    ready_date: Optional[datetime] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Search and filter partially filled containers with live dynamic pricing."""
    containers = await container_repo.search_available(
        db=db,
        origin_port_id=origin_port_id,
        destination_port_id=destination_port_id,
        min_volume_cbm=min_volume_cbm,
        min_weight_kg=min_weight_kg,
        cargo_type=cargo_type,
        ready_date=ready_date,
    )
    return [enrich_container_read(c) for c in containers]


@router.get("/provider/mine", response_model=List[ContainerRead])
async def get_my_containers(
    current_user: User = Depends(role_required([UserRole.PROVIDER])),
    db: AsyncSession = Depends(get_db),
):
    """Retrieve all containers listed by the current logistics provider."""
    profile = await provider_repo.get_by_user_id(db, current_user.id)
    if not profile:
        raise CargoLinkException(status_code=404, code="PROFILE_NOT_FOUND", message="Provider profile not found.")

    containers = await container_repo.list_by_provider(db, profile.id)
    return [enrich_container_read(c) for c in containers]


@router.get("/{container_id}", response_model=ContainerRead)
async def get_container(container_id: uuid.UUID, db: AsyncSession = Depends(get_db)):
    """Retrieve details for a single container listing."""
    container = await container_repo.get_with_details(db, container_id)
    if not container:
        raise EntityNotFoundException("Container", container_id)
    return enrich_container_read(container)


@router.post("", response_model=ContainerRead, status_code=status.HTTP_201_CREATED)
async def create_container_listing(
    data: ContainerCreate,
    current_user: User = Depends(role_required([UserRole.PROVIDER])),
    db: AsyncSession = Depends(get_db),
):
    """Verified providers post available cargo space in a partially filled container."""
    profile = await provider_repo.get_by_user_id(db, current_user.id)
    if not profile:
        raise CargoLinkException(status_code=404, code="PROFILE_NOT_FOUND", message="Provider profile not found.")

    if profile.verification_status != VerificationStatus.VERIFIED:
        raise CargoLinkException(
            status_code=403,
            code="PROVIDER_NOT_VERIFIED",
            message="Your company documents must be verified by an administrator before listing containers.",
        )

    cargo_types_list = [
        t.value if hasattr(t, "value") else str(t)
        for t in data.allowed_cargo_types
    ]

    container = Container(
        provider_id=profile.id,
        container_number=data.container_number.strip().upper(),
        container_type=data.container_type,
        origin_port_id=data.origin_port_id,
        destination_port_id=data.destination_port_id,
        departure_date=data.departure_date,
        cutoff_date=data.cutoff_date,
        total_volume_cbm=data.total_volume_cbm,
        total_weight_kg=data.total_weight_kg,
        available_volume_cbm=data.total_volume_cbm,
        available_weight_kg=data.total_weight_kg,
        base_price_per_cbm=data.base_price_per_cbm,
        min_booking_cbm=data.min_booking_cbm,
        is_dynamic_pricing_enabled=data.is_dynamic_pricing_enabled,
        allowed_cargo_types=cargo_types_list,
        status=ContainerStatus.AVAILABLE,
        version=1,
    )
    db.add(container)
    await db.commit()
    await db.refresh(container)

    loaded = await container_repo.get_with_details(db, container.id)
    return enrich_container_read(loaded)
