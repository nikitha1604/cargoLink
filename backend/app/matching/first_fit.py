import time
from typing import Dict, List, Optional
from app.matching.base import Assignment, BaseMatcher, ContainerItem, MatchResult, ShipmentItem
from app.matching.compatibility import is_cargo_compatible


class FirstFitMatcher(BaseMatcher):
    """
    First Fit Heuristic:
    Assigns shipment to the first container that satisfies:
    1. Origin and destination port match
    2. Cut-off date is after shipment ready date
    3. Cargo type is allowed
    4. Available CBM and weight >= required
    """
    def __init__(self):
        super().__init__("first_fit")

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
        assignments: List[Assignment] = []
        remaining_vol = shipment.volume_cbm
        remaining_wt = shipment.weight_kg

        for c in containers:
            if not self._is_eligible(c, shipment):
                continue

            if c.available_volume_cbm >= remaining_vol and c.available_weight_kg >= remaining_wt:
                cost = round(remaining_vol * c.effective_price_per_cbm, 2)
                assignments.append(
                    Assignment(
                        container_id=c.id,
                        container_number=c.container_number,
                        allocated_volume_cbm=remaining_vol,
                        allocated_weight_kg=remaining_wt,
                        unit_price_per_cbm=c.effective_price_per_cbm,
                        total_cost=cost,
                        match_score=1.0,
                    )
                )
                remaining_vol = 0.0
                break
            elif shipment.allow_split and c.available_volume_cbm > 0 and c.available_weight_kg > 0:
                # Fractional split
                alloc_vol = min(remaining_vol, c.available_volume_cbm)
                vol_ratio = alloc_vol / remaining_vol
                alloc_wt = min(remaining_wt, remaining_wt * vol_ratio)

                cost = round(alloc_vol * c.effective_price_per_cbm, 2)
                assignments.append(
                    Assignment(
                        container_id=c.id,
                        container_number=c.container_number,
                        allocated_volume_cbm=alloc_vol,
                        allocated_weight_kg=alloc_wt,
                        unit_price_per_cbm=c.effective_price_per_cbm,
                        total_cost=cost,
                        match_score=alloc_vol / shipment.volume_cbm,
                    )
                )
                remaining_vol -= alloc_vol
                remaining_wt -= alloc_wt
                if remaining_vol <= 0.001:
                    remaining_vol = 0.0
                    break

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        total_cost = sum(a.total_cost for a in assignments)

        return MatchResult(
            algorithm_name=self.name,
            execution_time_ms=round(elapsed_ms, 3),
            assignments=assignments,
            unmatched_volume_cbm=round(remaining_vol, 2),
            total_cost=total_cost,
            average_utilization_pct=0.0,
            success=remaining_vol == 0.0,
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

        # Clone containers available capacity
        state = {
            c.id: {"vol": c.available_volume_cbm, "wt": c.available_weight_kg}
            for c in containers
        }

        for s in shipments:
            placed = False
            for c in containers:
                if not self._is_eligible(c, s):
                    continue
                avail_vol = state[c.id]["vol"]
                avail_wt = state[c.id]["wt"]
                if avail_vol >= s.volume_cbm and avail_wt >= s.weight_kg:
                    state[c.id]["vol"] -= s.volume_cbm
                    state[c.id]["wt"] -= s.weight_kg
                    cost = round(s.volume_cbm * c.effective_price_per_cbm, 2)
                    all_assignments.append(
                        Assignment(
                            container_id=c.id,
                            container_number=c.container_number,
                            allocated_volume_cbm=s.volume_cbm,
                            allocated_weight_kg=s.weight_kg,
                            unit_price_per_cbm=c.effective_price_per_cbm,
                            total_cost=cost,
                            match_score=1.0,
                        )
                    )
                    placed = True
                    break
            if not placed:
                total_unmatched += s.volume_cbm

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        total_cost = sum(a.total_cost for a in all_assignments)

        # Compute utilization across containers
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
