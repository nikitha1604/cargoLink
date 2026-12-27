import uuid
from typing import List
from fastapi import APIRouter, Depends, File, Form, UploadFile, status
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.dependencies import role_required
from app.core.exceptions import CargoLinkException
from app.models.provider import DocumentType
from app.models.user import User, UserRole
from app.repositories.provider_repo import provider_repo
from app.schemas.provider import ProviderDocumentRead, ProviderProfileRead
from app.services.provider_service import provider_service

router = APIRouter(prefix="/providers", tags=["Providers"])


@router.get("/me", response_model=ProviderProfileRead)
async def get_my_provider_profile(
    current_user: User = Depends(role_required([UserRole.PROVIDER])),
    db: AsyncSession = Depends(get_db),
):
    profile = await provider_repo.get_by_user_id(db, current_user.id)
    if not profile:
        raise CargoLinkException(status_code=404, code="PROFILE_NOT_FOUND", message="Provider profile not found.")
    return profile


@router.post("/me/documents", response_model=ProviderDocumentRead, status_code=status.HTTP_201_CREATED)
async def upload_kyc_document(
    document_type: DocumentType = Form(...),
    file: UploadFile = File(...),
    current_user: User = Depends(role_required([UserRole.PROVIDER])),
    db: AsyncSession = Depends(get_db),
):
    profile = await provider_repo.get_by_user_id(db, current_user.id)
    if not profile:
        raise CargoLinkException(status_code=404, code="PROFILE_NOT_FOUND", message="Provider profile not found.")

    doc = await provider_service.upload_kyc_document(
        db=db,
        provider_profile_id=profile.id,
        document_type=document_type,
        file=file,
    )
    await db.commit()
    return doc


@router.get("/me/documents", response_model=List[ProviderDocumentRead])
async def list_my_kyc_documents(
    current_user: User = Depends(role_required([UserRole.PROVIDER])),
    db: AsyncSession = Depends(get_db),
):
    profile = await provider_repo.get_by_user_id(db, current_user.id)
    if not profile:
        raise CargoLinkException(status_code=404, code="PROFILE_NOT_FOUND", message="Provider profile not found.")

    return await provider_repo.get_documents_by_provider(db, profile.id)
