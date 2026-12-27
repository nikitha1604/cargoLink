import asyncio
import sys
from pathlib import Path

# Add backend directory to sys.path
sys.path.append(str(Path(__file__).resolve().parent.parent))

from app.core.database import engine
from app.models import Base


async def create_tables():
    """Create all tables in the PostgreSQL database directly."""
    print("Connecting to PostgreSQL and creating tables...")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("All database tables created successfully!")


if __name__ == "__main__":
    asyncio.run(create_tables())
