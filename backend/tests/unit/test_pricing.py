from datetime import datetime, timedelta, timezone
from app.models.container import Container
from app.services.dynamic_pricing import dynamic_pricing_engine


def test_dynamic_pricing_decay():
    now = datetime.now(timezone.utc)
    c = Container(
        total_volume_cbm=33.2,
        total_weight_kg=28000.0,
        available_volume_cbm=30.0,  # mostly empty
        available_weight_kg=25000.0,
        base_price_per_cbm=100.0,
        is_dynamic_pricing_enabled=True,
        cutoff_date=now + timedelta(days=2),
        departure_date=now + timedelta(days=5),
        created_at=now - timedelta(days=8),  # 80% time elapsed
    )

    price = dynamic_pricing_engine.calculate_effective_price(c, current_time=now)
    # Price should discount as cutoff approaches with mostly empty container
    assert price < 100.0
    assert price >= 60.0  # floor ratio 60%


def test_dynamic_pricing_floor_bound():
    now = datetime.now(timezone.utc)
    c = Container(
        total_volume_cbm=33.2,
        total_weight_kg=28000.0,
        available_volume_cbm=33.2,  # 100% empty
        available_weight_kg=28000.0,
        base_price_per_cbm=100.0,
        is_dynamic_pricing_enabled=True,
        cutoff_date=now + timedelta(hours=1),
        departure_date=now + timedelta(days=1),
        created_at=now - timedelta(days=10),
    )

    price = dynamic_pricing_engine.calculate_effective_price(c, current_time=now)
    assert price >= 60.0  # respects floor_ratio 0.60
