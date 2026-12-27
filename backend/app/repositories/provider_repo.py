import uuid
from typing import List, Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload
from app.models.provider import DocumentType, ProviderDocument, ProviderProfile, VerificationStatus
from app.repositories.base import BaseRepository


class ProviderRepository(BaseRepository[ProviderProfile]):
    def __init__(self):
        super().__init__(ProviderProfile)

    async def get_by_user_id(self, db: AsyncSession, user_id: uuid.UUID) -> Optional[ProviderProfile]:
        result = await db.execute(
            select(ProviderProfile)
            .where(ProviderProfile.user_id == user_id)
            .options(selectinload(ProviderProfile.documents))
        )
        return result.scalar_one_or_none()

    async def get_with_documents(self, db: AsyncSession, profile_id: uuid.UUID) -> Optional[ProviderProfile]:
        result = await db.execute(
            select(ProviderProfile)
            .where(ProviderProfile.id == profile_id)
            .options(selectinload(ProviderProfile.documents))
        )
        return result.scalar_one_or_none()

    async def list_by_verification_status(
        self,
        db: AsyncSession,
        status: VerificationStatus,
        limit: int = 50,
        offset: int = 0
    ) -> List[ProviderProfile]:
        result = await db.execute(
            select(ProviderProfile)
            .where(ProviderProfile.verification_status == status)
            .options(selectinload(ProviderProfile.documents))
            .limit(limit)
            .offset(offset)
        )
        return list(result.scalars().all())

    async def add_document(
        self,
        db: AsyncSession,
        provider_id: uuid.UUID,
        document_type: DocumentType,
        file_name: str,
        file_path: str,
        file_size_bytes: int,
        mime_type: str,
    ) -> ProviderDocument:
        doc = ProviderDocument(
            provider_id=provider_id,
            document_type=document_type,
            file_name=file_name,
            file_path=file_path,
            file_size_bytes=file_size_bytes,
            mime_type=mime_type,
        )
        db.add(doc)
        await db.flush()
        return doc

    async def get_documents_by_provider(
        self,
        db: AsyncSession,
        provider_id: uuid.UUID
    ) -> List[ProviderDocument]:
        result = await db.execute(
            select(ProviderDocument).where(ProviderDocument.provider_id == provider_id)
        )
        return list(result.scalars().all())


provider_repo = ProviderRepository()
