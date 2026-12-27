from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Dict, List, Optional


@dataclass
class ContainerItem:
    id: str
    container_number: str
    origin_port_id: str
    destination_port_id: str
    departure_date: datetime
    cutoff_date: datetime
    total_volume_cbm: float
    total_weight_kg: float
    available_volume_cbm: float
    available_weight_kg: float
    base_price_per_cbm: float
    effective_price_per_cbm: float
    allowed_cargo_types: List[str]
    provider_trust_score: float = 1.0
    provider_name: str = ""
    origin_coords: tuple[float, float] = (0.0, 0.0)  # (lat, lon)
    destination_coords: tuple[float, float] = (0.0, 0.0)


@dataclass
class ShipmentItem:
    id: str
    origin_port_id: str
    destination_port_id: str
    volume_cbm: float
    weight_kg: float
    cargo_type: str
    ready_date: datetime
    allow_split: bool = False


@dataclass
class Assignment:
    container_id: str
    container_number: str
    allocated_volume_cbm: float
    allocated_weight_kg: float
    unit_price_per_cbm: float
    total_cost: float
    match_score: float
    score_breakdown: Dict[str, float] = field(default_factory=dict)


@dataclass
class MatchResult:
    algorithm_name: str
    execution_time_ms: float
    assignments: List[Assignment]
    unmatched_volume_cbm: float
    total_cost: float
    average_utilization_pct: float
    success: bool


class BaseMatcher(ABC):
    """Abstract interface implemented by all CargoLink matching algorithms."""
    def __init__(self, name: str):
        self.name = name

    @abstractmethod
    def match(
        self,
        containers: List[ContainerItem],
        shipment: ShipmentItem,
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        """Matches a shipment to one or more available containers."""
        pass

    @abstractmethod
    def match_batch(
        self,
        containers: List[ContainerItem],
        shipments: List[ShipmentItem],
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        """Batch matching of multiple shipments across a pool of containers."""
        pass
