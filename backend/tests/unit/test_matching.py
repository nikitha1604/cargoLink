from datetime import datetime, timedelta, timezone
from app.matching import MATCHER_REGISTRY
from app.matching.base import ContainerItem, ShipmentItem


def build_test_scenario():
    now = datetime.now(timezone.utc)
    containers = [
        ContainerItem(
            id="c1",
            container_number="MSKU-001",
            origin_port_id="INNSA",
            destination_port_id="SGSIN",
            departure_date=now + timedelta(days=10),
            cutoff_date=now + timedelta(days=6),
            total_volume_cbm=33.2,
            total_weight_kg=28000.0,
            available_volume_cbm=12.0,
            available_weight_kg=8000.0,
            base_price_per_cbm=80.0,
            effective_price_per_cbm=72.0,
            allowed_cargo_types=["GENERAL", "FOOD_GRADE"],
            provider_trust_score=4.5,
        ),
        ContainerItem(
            id="c2",
            container_number="CMAU-002",
            origin_port_id="INNSA",
            destination_port_id="SGSIN",
            departure_date=now + timedelta(days=12),
            cutoff_date=now + timedelta(days=8),
            total_volume_cbm=67.7,
            total_weight_kg=26500.0,
            available_volume_cbm=25.0,
            available_weight_kg=15000.0,
            base_price_per_cbm=95.0,
            effective_price_per_cbm=90.0,
            allowed_cargo_types=["GENERAL", "HAZARDOUS"],
            provider_trust_score=4.0,
        ),
    ]

    shipment = ShipmentItem(
        id="s1",
        origin_port_id="INNSA",
        destination_port_id="SGSIN",
        volume_cbm=8.0,
        weight_kg=4000.0,
        cargo_type="GENERAL",
        ready_date=now + timedelta(days=2),
        allow_split=False,
    )
    return containers, shipment


def test_first_fit_matches():
    containers, shipment = build_test_scenario()
    matcher = MATCHER_REGISTRY["first_fit"]()
    res = matcher.match(containers, shipment)
    assert res.success is True
    assert len(res.assignments) == 1
    assert res.assignments[0].container_id == "c1"
    assert res.assignments[0].allocated_volume_cbm == 8.0


def test_best_fit_picks_tightest_container():
    containers, shipment = build_test_scenario()
    matcher = MATCHER_REGISTRY["best_fit"]()
    res = matcher.match(containers, shipment)
    assert res.success is True
    # c1 has 12 CBM (residual 4 CBM), c2 has 25 CBM (residual 17 CBM) -> best fit picks c1
    assert res.assignments[0].container_id == "c1"


def test_weighted_score_returns_breakdown():
    containers, shipment = build_test_scenario()
    matcher = MATCHER_REGISTRY["weighted_score"]()
    res = matcher.match(containers, shipment)
    assert res.success is True
    assert len(res.assignments) > 0
    top = res.assignments[0]
    assert "utilisation_gain" in top.score_breakdown
    assert "price_score" in top.score_breakdown
    assert "time_fit" in top.score_breakdown
    assert "proximity" in top.score_breakdown
    assert "provider_trust" in top.score_breakdown
    assert top.match_score > 0.0


def test_ortools_optimal_solver():
    containers, shipment = build_test_scenario()
    matcher = MATCHER_REGISTRY["ortools_optimal"]()
    res = matcher.match(containers, shipment)
    assert res.success is True
    assert len(res.assignments) == 1
    assert res.unmatched_volume_cbm == 0.0


def test_cargo_incompatibility_rejection():
    containers, shipment = build_test_scenario()
    # Food grade shipment cannot enter c2 (allowed: GENERAL, HAZARDOUS)
    shipment.cargo_type = "FOOD_GRADE"
    # Make c1 too small for shipment
    containers[0].available_volume_cbm = 4.0

    matcher = MATCHER_REGISTRY["first_fit"]()
    res = matcher.match(containers, shipment)
    assert res.success is False
    assert res.unmatched_volume_cbm == 8.0
