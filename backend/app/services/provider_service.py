import uuid
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.exceptions import CargoLinkException, EntityNotFoundException
from app.core.storage import storage_service
from app.models.provider import DocumentType, ProviderDocument, ProviderProfile, VerificationStatus
from app.repositories.provider_repo import provider_repo


class ProviderService:
    @staticmethod
    def compute_trust_score(
        status: VerificationStatus,
        completed_bookings: int,
        cancellations: int
    ) -> float:
        """
        Compute carrier trust metric between 0.0 and 5.0.
        Score = 5.0 * (0.40 * S_verif + 0.35 * min(1.0, N_comp / 20) + 0.25 * (1.0 - N_canc / (N_total + 1)))
        """
        if status == VerificationStatus.VERIFIED:
            s_verif = 1.0
        elif status == VerificationStatus.PENDING:
            s_verif = 0.3
        else:
            s_verif = 0.0

        comp_factor = min(1.0, completed_bookings / 20.0)

        total_orders = completed_bookings + cancellations
        canc_factor = 1.0 - (cancellations / (total_orders + 1.0))

        raw_score = 5.0 * (0.40 * s_verif + 0.35 * comp_factor + 0.25 * canc_factor)
        return round(min(max(raw_score, 0.0), 5.0), 2)

    async def upload_kyc_document(
        self,
        db: AsyncSession,
        provider_profile_id: uuid.UUID,
        document_type: DocumentType,
        file: UploadFile
    ) -> ProviderDocument:
        profile = await provider_repo.get_by_id(db, provider_profile_id)
        if not profile:
            raise EntityNotFoundException("ProviderProfile", provider_profile_id)

        file_name, file_path, file_size_bytes, mime_type = await storage_service.save_file(
            file,
            subfolder="provider_kyc"
        )

        doc = await provider_repo.add_document(
            db=db,
            provider_id=profile.id,
            document_type=document_type,
            file_name=file_name,
            file_path=file_path,
            file_size_bytes=file_size_bytes,
            mime_type=mime_type,
        )
        return doc

    async def verify_provider(
        self,
        db: AsyncSession,
        provider_profile_id: uuid.UUID,
        new_status: VerificationStatus,
        notes: Optional[str] = None
    ) -> ProviderProfile:
        profile = await provider_repo.get_by_id(db, provider_profile_id)
        if not profile:
            raise EntityNotFoundException("ProviderProfile", provider_profile_id)

        profile.verification_status = new_status
        profile.verification_notes = notes
        if new_status == VerificationStatus.VERIFIED:
            profile.verified_at = datetime.now(timezone.utc)

        # Recalculate trust score
        profile.trust_score = self.compute_trust_score(
            profile.verification_status,
            profile.total_bookings_completed,
            profile.total_cancellations,
        )

        await db.flush()
        return profile


provider_service = ProviderService()
