from datetime import datetime, timezone
from typing import Dict, List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from app.core.database import get_db
from app.matching import MATCHER_REGISTRY, get_matcher
from app.matching.base import ContainerItem, ShipmentItem
from app.models.container import Container
from app.repositories.container_repo import container_repo
from app.schemas.container import ContainerRead
from app.schemas.matching import MatchCandidate, MatchResponse, ScoreBreakdown, ShipmentRequest
from app.services.dynamic_pricing import dynamic_pricing_engine

router = APIRouter(prefix="/matching", tags=["Matching & Optimization Engine"])


def container_to_item(c: Container) -> ContainerItem:
    eff_price = dynamic_pricing_engine.calculate_effective_price(c)
    return ContainerItem(
        id=str(c.id),
        container_number=c.container_number,
        origin_port_id=str(c.origin_port_id),
        destination_port_id=str(c.destination_port_id),
        departure_date=c.departure_date,
        cutoff_date=c.cutoff_date,
        total_volume_cbm=c.total_volume_cbm,
        total_weight_kg=c.total_weight_kg,
        available_volume_cbm=c.available_volume_cbm,
        available_weight_kg=c.available_weight_kg,
        base_price_per_cbm=c.base_price_per_cbm,
        effective_price_per_cbm=eff_price,
        allowed_cargo_types=c.allowed_cargo_types or [],
        provider_trust_score=c.provider.trust_score if c.provider else 1.0,
        provider_name=c.provider.company_name if c.provider else "",
        origin_coords=(c.origin_port.latitude, c.origin_port.longitude) if c.origin_port else (0.0, 0.0),
        destination_coords=(c.destination_port.latitude, c.destination_port.longitude) if c.destination_port else (0.0, 0.0),
    )


@router.post("/search", response_model=MatchResponse)
async def search_and_match(
    request: ShipmentRequest,
    algorithm: str = Query("weighted_score", description="Algorithm: weighted_score, first_fit, best_fit, first_fit_decreasing, ortools_optimal"),
    db: AsyncSession = Depends(get_db),
):

    """
    Search and match available partially filled containers.
    Algorithms available:
    - `weighted_score` (Multi-objective proposed with score breakdown)
    - `first_fit`
    - `best_fit`
    - `first_fit_decreasing`
    - `ortools_optimal` (Google OR-Tools CP-SAT baseline)
    """
    # 1. Fetch available containers matching route
    containers_db = await container_repo.search_available(
        db=db,
        origin_port_id=request.origin_port_id,
        destination_port_id=request.destination_port_id,
        min_volume_cbm=request.volume_cbm if not request.allow_split else None,
        min_weight_kg=request.weight_kg if not request.allow_split else None,
        cargo_type=request.cargo_type,
        ready_date=request.ready_date,
    )

    if not containers_db:
        return MatchResponse(
            algorithm_used=algorithm,
            execution_time_ms=0.0,
            candidates=[],
            total_options_found=0,
        )

    # Convert to pure domain items
    container_items = [container_to_item(c) for c in containers_db]
    container_map = {str(c.id): c for c in containers_db}

    cargo_str = request.cargo_type.value if hasattr(request.cargo_type, "value") else str(request.cargo_type)
    shipment_item = ShipmentItem(
        id="query",
        origin_port_id=str(request.origin_port_id),
        destination_port_id=str(request.destination_port_id),
        volume_cbm=request.volume_cbm,
        weight_kg=request.weight_kg,
        cargo_type=cargo_str,
        ready_date=request.ready_date,
        allow_split=request.allow_split,
    )

    weights = request.weights
    matcher = get_matcher(algorithm)
    result = matcher.match(container_items, shipment_item, weights)

    candidates: List[MatchCandidate] = []
    now = datetime.now(timezone.utc)

    for assign in result.assignments:
        c_db = container_map.get(assign.container_id)
        if not c_db:
            continue

        days_left = max(0.0, (c_db.cutoff_date - now).total_seconds() / 86400.0)

        # Build ScoreBreakdown
        breakdown_dict = assign.score_breakdown or {
            "utilisation_gain": 1.0,
            "price_score": 1.0,
            "time_fit": 1.0,
            "proximity": 1.0,
            "provider_trust": round(c_db.provider.trust_score / 5.0, 2) if c_db.provider else 0.5,
            "total_weighted_score": assign.match_score,
            "weights_applied": {},
        }

        score_obj = ScoreBreakdown(
            utilisation_gain=breakdown_dict.get("utilisation_gain", 1.0),
            price_score=breakdown_dict.get("price_score", 1.0),
            time_fit=breakdown_dict.get("time_fit", 1.0),
            proximity=breakdown_dict.get("proximity", 1.0),
            provider_trust=breakdown_dict.get("provider_trust", 1.0),
            total_weighted_score=breakdown_dict.get("total_weighted_score", assign.match_score),
            weights_applied=breakdown_dict.get("weights_applied", {}),
        )

        eff_price = dynamic_pricing_engine.calculate_effective_price(c_db)
        c_read = ContainerRead(
            id=c_db.id,
            provider_id=c_db.provider_id,
            container_number=c_db.container_number,
            container_type=c_db.container_type,
            origin_port_id=c_db.origin_port_id,
            destination_port_id=c_db.destination_port_id,
            departure_date=c_db.departure_date,
            cutoff_date=c_db.cutoff_date,
            total_volume_cbm=c_db.total_volume_cbm,
            total_weight_kg=c_db.total_weight_kg,
            available_volume_cbm=c_db.available_volume_cbm,
            available_weight_kg=c_db.available_weight_kg,
            base_price_per_cbm=c_db.base_price_per_cbm,
            current_effective_price_per_cbm=eff_price,
            min_booking_cbm=c_db.min_booking_cbm,
            is_dynamic_pricing_enabled=c_db.is_dynamic_pricing_enabled,
            allowed_cargo_types=c_db.allowed_cargo_types,
            status=c_db.status,
            version=c_db.version,
            created_at=c_db.created_at,
            updated_at=c_db.updated_at,
            origin_port=c_db.origin_port,
            destination_port=c_db.destination_port,
            provider_company_name=c_db.provider.company_name if c_db.provider else None,
            provider_trust_score=c_db.provider.trust_score if c_db.provider else None,
        )

        candidates.append(
            MatchCandidate(
                container=c_read,
                match_score=assign.match_score,
                score_breakdown=score_obj,
                unit_price_per_cbm=assign.unit_price_per_cbm,
                estimated_total_cost=assign.total_cost,
                days_until_cutoff=round(days_left, 1),
            )
        )

    return MatchResponse(
        algorithm_used=algorithm,
        execution_time_ms=result.execution_time_ms,
        candidates=candidates,
        total_options_found=len(candidates),
    )
