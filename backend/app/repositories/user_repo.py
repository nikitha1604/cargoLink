import uuid
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.user import User
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self):
        super().__init__(User)

    async def get_by_email(self, db: AsyncSession, email: str) -> Optional[User]:
        result = await db.execute(select(User).where(User.email == email.strip().lower()))
        return result.scalar_one_or_none()

    async def get_with_profile(self, db: AsyncSession, user_id: uuid.UUID) -> Optional[User]:
        from sqlalchemy.orm import selectinload
        result = await db.execute(
            select(User)
            .where(User.id == user_id)
            .options(selectinload(User.provider_profile))
        )
        return result.scalar_one_or_none()


user_repo = UserRepository()
