from typing import List
from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import role_required
from app.core.exceptions import EntityNotFoundException
from app.models.port import Port
from app.models.user import User, UserRole
from app.repositories.port_repo import port_repo
from app.schemas.port import PortCreate, PortRead

router = APIRouter(prefix="/ports", tags=["Ports"])


@router.get("", response_model=List[PortRead])
async def list_ports(db: AsyncSession = Depends(get_db)):
    """List all available maritime origin and destination ports."""
    return await port_repo.list_all_ordered(db)


@router.get("/{code}", response_model=PortRead)
async def get_port_by_code(code: str, db: AsyncSession = Depends(get_db)):
    """Lookup port by UN/LOCODE (e.g. INNSA, SGSIN)."""
    port = await port_repo.get_by_code(db, code)
    if not port:
        raise EntityNotFoundException("Port", code)
    return port


@router.post("", response_model=PortRead, status_code=status.HTTP_201_CREATED)
async def create_port(
    data: PortCreate,
    current_user: User = Depends(role_required([UserRole.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    """Admin-only: register a new seaport."""
    port = Port(**data.model_dump())
    db.add(port)
    await db.commit()
    await db.refresh(port)
    return port
