import uuid
from typing import List
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.chat import ChatMessage
from app.repositories.base import BaseRepository


class ChatRepository(BaseRepository[ChatMessage]):
    def __init__(self):
        super().__init__(ChatMessage)

    async def get_messages_for_booking(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID,
        limit: int = 100
    ) -> List[ChatMessage]:
        result = await db.execute(
            select(ChatMessage)
            .where(ChatMessage.booking_id == booking_id)
            .options(selectinload(ChatMessage.sender))
            .order_by(ChatMessage.created_at.asc())
            .limit(limit)
        )
        return list(result.scalars().all())

    async def mark_messages_as_read(
        self,
        db: AsyncSession,
        booking_id: uuid.UUID,
        reader_id: uuid.UUID
    ) -> int:
        result = await db.execute(
            select(ChatMessage)
            .where(
                ChatMessage.booking_id == booking_id,
                ChatMessage.sender_id != reader_id,
                ChatMessage.is_read.is_(False)
            )
        )
        unread = list(result.scalars().all())
        for msg in unread:
            msg.is_read = True
        if unread:
            await db.flush()
        return len(unread)


chat_repo = ChatRepository()
