import uuid
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.port import Port
from app.repositories.base import BaseRepository


class PortRepository(BaseRepository[Port]):
    def __init__(self):
        super().__init__(Port)

    async def get_by_code(self, db: AsyncSession, code: str) -> Optional[Port]:
        result = await db.execute(select(Port).where(Port.code == code.upper().strip()))
        return result.scalar_one_or_none()

    async def list_all_ordered(self, db: AsyncSession) -> List[Port]:
        result = await db.execute(select(Port).order_by(Port.country, Port.name))
        return list(result.scalars().all())


port_repo = PortRepository()
