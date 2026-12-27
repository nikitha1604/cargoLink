import time
from typing import Dict, List, Optional
from app.matching.base import Assignment, BaseMatcher, ContainerItem, MatchResult, ShipmentItem
from app.matching.compatibility import is_cargo_compatible


class BestFitMatcher(BaseMatcher):
    """
    Best Fit Heuristic:
    Assigns shipment to the container that minimizes the leftover volume,
    maximizing packing tightness and leaving larger contiguous spaces elsewhere.
    """
    def __init__(self):
        super().__init__("best_fit")

    def _is_eligible(self, c: ContainerItem, s: ShipmentItem) -> bool:
        return (
            c.origin_port_id == s.origin_port_id
            and c.destination_port_id == s.destination_port_id
            and c.cutoff_date >= s.ready_date
            and is_cargo_compatible(s.cargo_type, c.allowed_cargo_types)
        )

    def match(
        self,
        containers: List[ContainerItem],
        shipment: ShipmentItem,
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        start_time = time.perf_counter()
        best_container: Optional[ContainerItem] = None
        min_residual_vol = float("inf")

        for c in containers:
            if not self._is_eligible(c, shipment):
                continue

            if c.available_volume_cbm >= shipment.volume_cbm and c.available_weight_kg >= shipment.weight_kg:
                residual = c.available_volume_cbm - shipment.volume_cbm
                if residual < min_residual_vol:
                    min_residual_vol = residual
                    best_container = c

        assignments: List[Assignment] = []
        unmatched = shipment.volume_cbm

        if best_container:
            cost = round(shipment.volume_cbm * best_container.effective_price_per_cbm, 2)
            assignments.append(
                Assignment(
                    container_id=best_container.id,
                    container_number=best_container.container_number,
                    allocated_volume_cbm=shipment.volume_cbm,
                    allocated_weight_kg=shipment.weight_kg,
                    unit_price_per_cbm=best_container.effective_price_per_cbm,
                    total_cost=cost,
                    match_score=1.0,
                )
            )
            unmatched = 0.0

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        total_cost = sum(a.total_cost for a in assignments)

        return MatchResult(
            algorithm_name=self.name,
            execution_time_ms=round(elapsed_ms, 3),
            assignments=assignments,
            unmatched_volume_cbm=round(unmatched, 2),
            total_cost=total_cost,
            average_utilization_pct=0.0,
            success=unmatched == 0.0,
        )

    def match_batch(
        self,
        containers: List[ContainerItem],
        shipments: List[ShipmentItem],
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        start_time = time.perf_counter()
        all_assignments: List[Assignment] = []
        total_unmatched = 0.0

        state = {
            c.id: {"vol": c.available_volume_cbm, "wt": c.available_weight_kg}
            for c in containers
        }

        for s in shipments:
            best_c: Optional[ContainerItem] = None
            min_residual = float("inf")

            for c in containers:
                if not self._is_eligible(c, s):
                    continue
                avail_vol = state[c.id]["vol"]
                avail_wt = state[c.id]["wt"]
                if avail_vol >= s.volume_cbm and avail_wt >= s.weight_kg:
                    residual = avail_vol - s.volume_cbm
                    if residual < min_residual:
                        min_residual = residual
                        best_c = c

            if best_c:
                state[best_c.id]["vol"] -= s.volume_cbm
                state[best_c.id]["wt"] -= s.weight_kg
                cost = round(s.volume_cbm * best_c.effective_price_per_cbm, 2)
                all_assignments.append(
                    Assignment(
                        container_id=best_c.id,
                        container_number=best_c.container_number,
                        allocated_volume_cbm=s.volume_cbm,
                        allocated_weight_kg=s.weight_kg,
                        unit_price_per_cbm=best_c.effective_price_per_cbm,
                        total_cost=cost,
                        match_score=1.0,
                    )
                )
            else:
                total_unmatched += s.volume_cbm

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        total_cost = sum(a.total_cost for a in all_assignments)

        used_vol = sum(c.available_volume_cbm - state[c.id]["vol"] for c in containers)
        total_avail = sum(c.available_volume_cbm for c in containers)
        util_pct = (used_vol / total_avail * 100.0) if total_avail > 0 else 0.0

        return MatchResult(
            algorithm_name=self.name,
            execution_time_ms=round(elapsed_ms, 3),
            assignments=all_assignments,
            unmatched_volume_cbm=round(total_unmatched, 2),
            total_cost=round(total_cost, 2),
            average_utilization_pct=round(util_pct, 2),
            success=total_unmatched == 0.0,
        )
