import asyncio
import pytest
from app.core.database import AsyncSessionLocal
from app.core.exceptions import InsufficientCapacityException
from app.models.container import CargoCategory, Container
from app.models.user import User, UserRole
from app.repositories.container_repo import container_repo
from app.repositories.user_repo import user_repo
from app.schemas.booking import HoldRequest
from app.services.booking_service import booking_service


@pytest.mark.asyncio
async def test_concurrent_holds_prevent_double_booking():
    """
    Race condition simulation:
    Attempts to place multiple concurrent holds exceeding available container capacity.
    SELECT ... FOR UPDATE ensures serialization:
    Capacity is deducted safely with zero over-allocation.
    """
    async with AsyncSessionLocal() as session:
        # 1. Fetch trader and available container
        trader = await user_repo.get_by_email(session, "trader@globalexports.com")
        assert trader is not None

        containers = await container_repo.search_available(session)
        assert len(containers) > 0
        target = containers[0]
        # Reset capacity to 20.0 CBM to ensure repeatable isolated test runs
        target.available_volume_cbm = 20.0
        target.available_weight_kg = 15000.0
        await session.commit()
        await session.refresh(target)
        initial_avail_cbm = target.available_volume_cbm

    # We request volume that is > 50% of available space (e.g. 70%)
    request_cbm = round(initial_avail_cbm * 0.70, 2)
    request_wt = 1000.0

    async def attempt_hold():
        async with AsyncSessionLocal() as thread_session:
            # Re-fetch trader inside task session
            t = await user_repo.get_by_email(thread_session, "trader@globalexports.com")
            hold_req = HoldRequest(
                container_id=target.id,
                allocated_volume_cbm=request_cbm,
                allocated_weight_kg=request_wt,
                cargo_type=CargoCategory.GENERAL,
                cargo_description="Concurrency Race Test Cargo",
            )
            try:
                booking = await booking_service.create_hold(thread_session, t, hold_req)
                return ("SUCCESS", booking.id)
            except InsufficientCapacityException:
                return ("INSUFFICIENT_CAPACITY", None)
            except Exception as e:
                return ("ERROR", str(e))

    # Launch 3 simultaneous hold attempts
    results = await asyncio.gather(attempt_hold(), attempt_hold(), attempt_hold())

    successes = [r for r in results if r[0] == "SUCCESS"]
    rejected = [r for r in results if r[0] == "INSUFFICIENT_CAPACITY"]

    # Exactly 1 can succeed because request_cbm * 2 > initial_avail_cbm
    assert len(successes) == 1, f"Expected exactly 1 successful hold, got {len(successes)}"
    assert len(rejected) == 2, f"Expected 2 rejections, got {len(rejected)}"

    # Verify final container capacity
    async with AsyncSessionLocal() as final_session:
        final_container = await container_repo.get_by_id(final_session, target.id)
        expected_remaining = round(initial_avail_cbm - request_cbm, 2)
        assert abs(final_container.available_volume_cbm - expected_remaining) < 0.05
