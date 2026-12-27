from fastapi import APIRouter
from app.api.v1.admin import router as admin_router
from app.api.v1.auth import router as auth_router
from app.api.v1.bookings import router as bookings_router
from app.api.v1.chat import router as chat_router
from app.api.v1.containers import router as containers_router
from app.api.v1.matching import router as matching_router
from app.api.v1.payments import router as payments_router
from app.api.v1.ports import router as ports_router
from app.api.v1.providers import router as providers_router
from app.api.v1.users import router as users_router

api_v1_router = APIRouter(prefix="/api/v1")

api_v1_router.include_router(auth_router)
api_v1_router.include_router(users_router)
api_v1_router.include_router(providers_router)
api_v1_router.include_router(ports_router)
api_v1_router.include_router(containers_router)
api_v1_router.include_router(bookings_router)
api_v1_router.include_router(payments_router)
api_v1_router.include_router(chat_router)
api_v1_router.include_router(matching_router)
api_v1_router.include_router(admin_router)
