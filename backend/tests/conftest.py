import pytest
from app.core.database import engine


@pytest.fixture(autouse=True)
async def dispose_engine():
    """Ensure engine pool connections are cleanly closed after each test."""
    yield
    await engine.dispose()
