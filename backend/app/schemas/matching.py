import uuid
from datetime import datetime
from typing import Dict, List, Optional
from pydantic import BaseModel, Field
from app.models.container import CargoCategory
from app.schemas.container import ContainerRead


class ShipmentRequest(BaseModel):
    origin_port_id: uuid.UUID
    destination_port_id: uuid.UUID
    volume_cbm: float = Field(..., gt=0, description="Cargo volume in cubic meters")
    weight_kg: float = Field(..., gt=0, description="Cargo weight in kilograms")
    cargo_type: CargoCategory = CargoCategory.GENERAL
    ready_date: datetime = Field(..., description="Date from which cargo is ready for loading")
    allow_split: bool = Field(default=False, description="Whether shipment can be split across containers")
    weights: Optional[Dict[str, float]] = Field(default=None, description="Optional custom weights for weighted_score algorithm")


class ScoreBreakdown(BaseModel):
    utilisation_gain: float = Field(..., description="Score 0.0 - 1.0 on space fill optimization")
    price_score: float = Field(..., description="Score 0.0 - 1.0 on price competitiveness")
    time_fit: float = Field(..., description="Score 0.0 - 1.0 on ready date vs cut-off timing")
    proximity: float = Field(..., description="Score 0.0 - 1.0 on port route fidelity")
    provider_trust: float = Field(..., description="Score 0.0 - 1.0 on carrier trust metric")
    total_weighted_score: float = Field(..., description="Weighted composite score")
    weights_applied: Dict[str, float]


class MatchCandidate(BaseModel):
    container: ContainerRead
    match_score: float
    score_breakdown: ScoreBreakdown
    unit_price_per_cbm: float
    estimated_total_cost: float
    days_until_cutoff: float


class MatchResponse(BaseModel):
    algorithm_used: str
    execution_time_ms: float
    candidates: List[MatchCandidate]
    total_options_found: int
