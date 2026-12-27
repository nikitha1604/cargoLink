from typing import Any, Optional
from fastapi import HTTPException, status


class CargoLinkException(HTTPException):
    """Base exception for all domain-specific CargoLink errors."""
    def __init__(
        self,
        status_code: int,
        code: str,
        message: str,
        details: Optional[Any] = None,
    ):
        super().__init__(
            status_code=status_code,
            detail={
                "code": code,
                "message": message,
                "details": details,
            }
        )


class EntityNotFoundException(CargoLinkException):
    def __init__(self, entity: str, identifier: Any):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            code="ENTITY_NOT_FOUND",
            message=f"{entity} with id '{identifier}' was not found.",
        )


class InsufficientCapacityException(CargoLinkException):
    def __init__(self, message: str = "Requested capacity is no longer available in this container."):
        super().__init__(
            status_code=status.HTTP_409_CONFLICT,
            code="INSUFFICIENT_CAPACITY",
            message=message,
        )


class HoldExpiredException(CargoLinkException):
    def __init__(self, message: str = "The space hold reservation has expired."):
        super().__init__(
            status_code=status.HTTP_410_GONE,
            code="HOLD_EXPIRED",
            message=message,
        )


class InvalidCredentialsException(CargoLinkException):
    def __init__(self, message: str = "Invalid email or password."):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message=message,
        )


class PermissionDeniedException(CargoLinkException):
    def __init__(self, message: str = "You do not have permission to perform this action."):
        super().__init__(
            status_code=status.HTTP_403_FORBIDDEN,
            code="PERMISSION_DENIED",
            message=message,
        )
