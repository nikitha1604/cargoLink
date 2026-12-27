import time
from typing import Dict, List, Optional
from app.matching.base import Assignment, BaseMatcher, ContainerItem, MatchResult, ShipmentItem
from app.matching.first_fit import FirstFitMatcher


class FirstFitDecreasingMatcher(BaseMatcher):
    """
    First Fit Decreasing (FFD) Heuristic:
    Sorts shipments descending by volume prior to placement.
    Proven to achieve an asymptotic approximation ratio within 11/9 * OPT for bin packing.
    """
    def __init__(self):
        super().__init__("first_fit_decreasing")
        self._ff = FirstFitMatcher()

    def match(
        self,
        containers: List[ContainerItem],
        shipment: ShipmentItem,
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        # For a single shipment, sort containers by remaining volume descending
        sorted_containers = sorted(
            containers,
            key=lambda c: c.available_volume_cbm,
            reverse=True
        )
        res = self._ff.match(sorted_containers, shipment, weights)
        res.algorithm_name = self.name
        return res

    def match_batch(
        self,
        containers: List[ContainerItem],
        shipments: List[ShipmentItem],
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        start_time = time.perf_counter()

        # Sort shipments by volume descending
        sorted_shipments = sorted(
            shipments,
            key=lambda s: s.volume_cbm,
            reverse=True
        )

        res = self._ff.match_batch(containers, sorted_shipments, weights)
        res.algorithm_name = self.name
        res.execution_time_ms = round((time.perf_counter() - start_time) * 1000.0, 3)
        return res
