from typing import Callable, List
from fastapi import Depends, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.core.exceptions import CargoLinkException, PermissionDeniedException
from app.core.security import decode_token
from app.models.user import User, UserRole

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Dependency that authenticates the user from JWT bearer token."""
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise CargoLinkException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
            message="Could not validate credentials or token expired.",
        )

    user_id = payload.get("sub")
    if not user_id:
        raise CargoLinkException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_TOKEN",
            message="Token payload is missing subject.",
        )

    user = await db.scalar(select(User).where(User.id == user_id))
    if not user:
        raise CargoLinkException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="USER_NOT_FOUND",
            message="User associated with this token does not exist.",
        )

    if not user.is_active:
        raise CargoLinkException(
            status_code=status.HTTP_403_FORBIDDEN,
            code="INACTIVE_USER",
            message="Your account has been deactivated.",
        )

    return user


def role_required(allowed_roles: List[UserRole]) -> Callable:
    """Factory dependency to restrict route access by UserRole."""
    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise PermissionDeniedException(
                f"Action restricted to {', '.join([r.value for r in allowed_roles])}."
            )
        return current_user
    return role_checker
