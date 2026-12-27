import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.api import api_v1_router
from app.core.config import settings
from app.core.database import AsyncSessionLocal, engine, get_db
from app.repositories.booking_repo import booking_repo
from app.repositories.container_repo import container_repo
from app.websocket.router import ws_router


async def background_hold_cleaner():
    """Background task running every 60 seconds to release expired holds."""
    while True:
        try:
            await asyncio.sleep(60)
            now = datetime.now(timezone.utc)
            async with AsyncSessionLocal() as session:
                expired = await booking_repo.get_all_expired_holds(session, now)
                for hold in expired:
                    hold.status = "HOLD_EXPIRED"
                    container = await container_repo.lock_container(session, hold.container_id)
                    if container:
                        container.available_volume_cbm += hold.allocated_volume_cbm
                        container.available_weight_kg += hold.allocated_weight_kg
                if expired:
                    await session.commit()
                    print(f"[Hold Sweeper] Released {len(expired)} expired hold reservations.")
        except asyncio.CancelledError:
            break
        except Exception as e:
            print(f"[Hold Sweeper Warning] Cleanup loop error: {e}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: test database connection
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        print("Connected to PostgreSQL successfully.")
    except Exception as e:
        print(f"Warning: PostgreSQL connection failed on startup: {e}")

    # Launch background hold sweeper
    cleaner_task = asyncio.create_task(background_hold_cleaner())

    yield

    # Shutdown: cancel task & dispose engine pool
    cleaner_task.cancel()
    await engine.dispose()
    print("PostgreSQL connection engine disposed.")


app = FastAPI(
    title="CargoLink API",
    description="Real-Time LCL Cargo Space Booking & Optimization Platform",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount Routers
app.include_router(api_v1_router)
app.include_router(ws_router)


@app.get("/", tags=["Root"])
async def root():
    return {
        "service": "CargoLink API",
        "version": "1.0.0",
        "status": "online",
        "docs": "/docs",
        "endpoints": {
            "auth": "/api/v1/auth",
            "containers": "/api/v1/containers",
            "matching": "/api/v1/matching",
            "bookings": "/api/v1/bookings",
            "payments": "/api/v1/payments",
            "ports": "/api/v1/ports",
            "chat": "/api/v1/chat",
            "admin": "/api/v1/admin",
            "websockets": "/ws",
        },
    }


@app.get("/health", tags=["Health"])
async def health_check(db: AsyncSession = Depends(get_db)):
    """Health check verifying database connectivity."""
    try:
        result = await db.execute(text("SELECT 1"))
        db_status = "healthy" if result.scalar() == 1 else "unhealthy"
    except Exception as e:
        db_status = f"error: {str(e)}"

    return {
        "status": "healthy" if db_status == "healthy" else "degraded",
        "database": db_status,
        "environment": settings.ENVIRONMENT,
    }

