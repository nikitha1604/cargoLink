from datetime import timedelta
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.config import settings
from app.core.exceptions import CargoLinkException, InvalidCredentialsException
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_password_hash,
    verify_password,
)
from app.models.provider import ProviderProfile, VerificationStatus
from app.models.user import User, UserRole
from app.repositories.provider_repo import provider_repo
from app.repositories.user_repo import user_repo
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserSummary


class AuthService:
    async def register(self, db: AsyncSession, data: RegisterRequest) -> TokenResponse:
        existing = await user_repo.get_by_email(db, data.email)
        if existing:
            raise CargoLinkException(
                status_code=400,
                code="EMAIL_EXISTS",
                message="An account with this email address already exists.",
            )

        if data.role == UserRole.PROVIDER and not data.company_name:
            raise CargoLinkException(
                status_code=400,
                code="MISSING_COMPANY_NAME",
                message="Company name is required for logistics provider accounts.",
            )

        user = User(
            email=data.email.strip().lower(),
            password_hash=get_password_hash(data.password),
            full_name=data.full_name.strip(),
            phone=data.phone,
            role=data.role,
            is_active=True,
        )
        db.add(user)
        await db.flush()

        # If user registered as PROVIDER, create profile skeleton
        if data.role == UserRole.PROVIDER:
            profile = ProviderProfile(
                user_id=user.id,
                company_name=data.company_name or data.full_name,
                registration_number=data.registration_number or "PENDING",
                verification_status=VerificationStatus.PENDING,
                trust_score=1.0,
            )
            db.add(profile)
            await db.flush()

        access_token = create_access_token(user.id, user.role.value)
        refresh_token = create_refresh_token(user.id)

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=UserSummary(
                id=str(user.id),
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                is_active=user.is_active,
            ),
        )

    async def authenticate(self, db: AsyncSession, data: LoginRequest) -> TokenResponse:
        user = await user_repo.get_by_email(db, data.email)
        if not user or not verify_password(data.password, user.password_hash):
            raise InvalidCredentialsException()

        if not user.is_active:
            raise CargoLinkException(
                status_code=403,
                code="INACTIVE_USER",
                message="Your account has been deactivated.",
            )

        access_token = create_access_token(user.id, user.role.value)
        refresh_token = create_refresh_token(user.id)

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=UserSummary(
                id=str(user.id),
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                is_active=user.is_active,
            ),
        )

    async def refresh_tokens(self, db: AsyncSession, refresh_token: str) -> TokenResponse:
        payload = decode_token(refresh_token)
        if not payload or payload.get("type") != "refresh":
            raise CargoLinkException(
                status_code=401,
                code="INVALID_REFRESH_TOKEN",
                message="Refresh token is invalid or expired.",
            )

        user_id = payload.get("sub")
        user = await user_repo.get_by_id(db, user_id)
        if not user or not user.is_active:
            raise CargoLinkException(
                status_code=401,
                code="USER_NOT_FOUND",
                message="User associated with token not found or inactive.",
            )

        new_access = create_access_token(user.id, user.role.value)
        new_refresh = create_refresh_token(user.id)

        return TokenResponse(
            access_token=new_access,
            refresh_token=new_refresh,
            expires_in_minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES,
            user=UserSummary(
                id=str(user.id),
                email=user.email,
                full_name=user.full_name,
                role=user.role,
                is_active=user.is_active,
            ),
        )


auth_service = AuthService()
