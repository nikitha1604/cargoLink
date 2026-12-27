import math
import time
from typing import Dict, List, Optional
from app.matching.base import Assignment, BaseMatcher, ContainerItem, MatchResult, ShipmentItem
from app.matching.compatibility import is_cargo_compatible


class WeightedScoreMatcher(BaseMatcher):
    """
    Proposed Research Algorithm:
    Multi-objective scoring ranking:
    weighted_score = w1*utilisation_gain + w2*price_score + w3*time_fit + w4*proximity + w5*provider_trust
    Weights are fully configurable for parametric research sweeps.
    """
    DEFAULT_WEIGHTS = {
        "utilisation_gain": 0.30,
        "price_score": 0.25,
        "time_fit": 0.20,
        "proximity": 0.15,
        "provider_trust": 0.10,
    }

    def __init__(self):
        super().__init__("weighted_score")

    @staticmethod
    def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Great-circle distance in kilometers."""
        r = 6371.0
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)

        a = (
            math.sin(delta_phi / 2.0) ** 2
            + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
        )
        c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
        return r * c

    def _is_eligible(self, c: ContainerItem, s: ShipmentItem) -> bool:
        return (
            c.origin_port_id == s.origin_port_id
            and c.destination_port_id == s.destination_port_id
            and c.cutoff_date >= s.ready_date
            and is_cargo_compatible(s.cargo_type, c.allowed_cargo_types)
        )

    def calculate_score(
        self,
        c: ContainerItem,
        s: ShipmentItem,
        max_price: float,
        min_price: float,
        weights: Dict[str, float]
    ) -> tuple[float, Dict[str, float]]:
        # 1. Utilisation Gain: what fraction of the container is filled after placement
        total_vol = max(c.total_volume_cbm, 1.0)
        already_used = total_vol - c.available_volume_cbm
        new_util = min(1.0, (already_used + s.volume_cbm) / total_vol)
        u_score = round(new_util, 4)

        # 2. Price Score: normalized competitiveness (lower price -> higher score)
        if max_price > min_price:
            p_score = round(1.0 - ((c.effective_price_per_cbm - min_price) / (max_price - min_price)), 4)
        else:
            p_score = 1.0
        p_score = max(0.0, min(1.0, p_score))

        # 3. Time Fit: buffer between shipment ready date and cutoff date
        buffer_days = (c.cutoff_date - s.ready_date).total_seconds() / 86400.0
        # Optimal buffer: 2 to 7 days
        if buffer_days < 0:
            t_score = 0.0
        elif 2.0 <= buffer_days <= 7.0:
            t_score = 1.0
        else:
            deviation = min(abs(buffer_days - 4.5), 20.0)
            t_score = round(max(0.2, 1.0 - (deviation / 20.0)), 4)

        # 4. Proximity Score: 1.0 for exact port match
        if c.origin_port_id == s.origin_port_id and c.destination_port_id == s.destination_port_id:
            prox_score = 1.0
        else:
            # Geographic proximity decay
            dist_km = self._haversine_km(
                c.origin_coords[0], c.origin_coords[1],
                s.origin_coords[0] if hasattr(s, "origin_coords") else c.origin_coords[0],
                s.origin_coords[1] if hasattr(s, "origin_coords") else c.origin_coords[1]
            )
            prox_score = round(max(0.0, 1.0 - (dist_km / 1000.0)), 4)

        # 5. Provider Trust Score (0.0 to 5.0 scaled to 0.0 to 1.0)
        trust_score = round(min(max(c.provider_trust_score / 5.0, 0.0), 1.0), 4)

        # Composite weighted sum
        total_score = (
            weights["utilisation_gain"] * u_score
            + weights["price_score"] * p_score
            + weights["time_fit"] * t_score
            + weights["proximity"] * prox_score
            + weights["provider_trust"] * trust_score
        )

        breakdown = {
            "utilisation_gain": u_score,
            "price_score": p_score,
            "time_fit": t_score,
            "proximity": prox_score,
            "provider_trust": trust_score,
            "total_weighted_score": round(total_score, 4),
            "weights_applied": weights,
        }

        return round(total_score, 4), breakdown

    def match(
        self,
        containers: List[ContainerItem],
        shipment: ShipmentItem,
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        start_time = time.perf_counter()
        active_weights = {**self.DEFAULT_WEIGHTS, **(weights or {})}

        # Normalize weights to sum to 1.0
        w_sum = sum(active_weights.values()) or 1.0
        active_weights = {k: v / w_sum for k, v in active_weights.items()}

        eligible_containers = [
            c for c in containers
            if self._is_eligible(c, shipment)
            and c.available_volume_cbm >= shipment.volume_cbm
            and c.available_weight_kg >= shipment.weight_kg
        ]

        if not eligible_containers:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return MatchResult(
                algorithm_name=self.name,
                execution_time_ms=round(elapsed_ms, 3),
                assignments=[],
                unmatched_volume_cbm=shipment.volume_cbm,
                total_cost=0.0,
                average_utilization_pct=0.0,
                success=False,
            )

        prices = [c.effective_price_per_cbm for c in eligible_containers]
        max_p = max(prices)
        min_p = min(prices)

        scored_candidates = []
        for c in eligible_containers:
            score, breakdown = self.calculate_score(c, shipment, max_p, min_p, active_weights)
            cost = round(shipment.volume_cbm * c.effective_price_per_cbm, 2)
            assignment = Assignment(
                container_id=c.id,
                container_number=c.container_number,
                allocated_volume_cbm=shipment.volume_cbm,
                allocated_weight_kg=shipment.weight_kg,
                unit_price_per_cbm=c.effective_price_per_cbm,
                total_cost=cost,
                match_score=score,
                score_breakdown=breakdown,
            )
            scored_candidates.append(assignment)

        # Sort descending by match score
        scored_candidates.sort(key=lambda a: a.match_score, reverse=True)

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0

        return MatchResult(
            algorithm_name=self.name,
            execution_time_ms=round(elapsed_ms, 3),
            assignments=scored_candidates,
            unmatched_volume_cbm=0.0,
            total_cost=scored_candidates[0].total_cost,
            average_utilization_pct=0.0,
            success=True,
        )

    def match_batch(
        self,
        containers: List[ContainerItem],
        shipments: List[ShipmentItem],
        weights: Optional[Dict[str, float]] = None,
    ) -> MatchResult:
        start_time = time.perf_counter()
        active_weights = {**self.DEFAULT_WEIGHTS, **(weights or {})}
        w_sum = sum(active_weights.values()) or 1.0
        active_weights = {k: v / w_sum for k, v in active_weights.items()}

        all_assignments: List[Assignment] = []
        total_unmatched = 0.0

        state = {
            c.id: {
                "vol": c.available_volume_cbm,
                "wt": c.available_weight_kg,
                "obj": c,
            }
            for c in containers
        }

        prices = [c.effective_price_per_cbm for c in containers] or [100.0]
        max_p = max(prices)
        min_p = min(prices)

        for s in shipments:
            best_assignment: Optional[Assignment] = None
            best_c_id: Optional[str] = None
            highest_score = -1.0

            for c_id, data in state.items():
                c = data["obj"]
                if not self._is_eligible(c, s):
                    continue
                if data["vol"] >= s.volume_cbm and data["wt"] >= s.weight_kg:
                    score, breakdown = self.calculate_score(c, s, max_p, min_p, active_weights)
                    if score > highest_score:
                        highest_score = score
                        best_c_id = c_id
                        cost = round(s.volume_cbm * c.effective_price_per_cbm, 2)
                        best_assignment = Assignment(
                            container_id=c.id,
                            container_number=c.container_number,
                            allocated_volume_cbm=s.volume_cbm,
                            allocated_weight_kg=s.weight_kg,
                            unit_price_per_cbm=c.effective_price_per_cbm,
                            total_cost=cost,
                            match_score=score,
                            score_breakdown=breakdown,
                        )

            if best_assignment and best_c_id:
                state[best_c_id]["vol"] -= s.volume_cbm
                state[best_c_id]["wt"] -= s.weight_kg
                all_assignments.append(best_assignment)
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
