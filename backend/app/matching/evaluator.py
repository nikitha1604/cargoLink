from typing import Dict, List
from app.matching.base import ContainerItem, MatchResult, ShipmentItem


def evaluate_benchmark(
    algorithm_name: str,
    result: MatchResult,
    containers: List[ContainerItem],
    shipments: List[ShipmentItem],
) -> Dict[str, float]:
    """
    Computes comparative research metrics across algorithms:
    - Utilisation %
    - Unmatched %
    - Cost savings % vs full container rate
    - Execution time (ms)
    """
    total_requested_vol = sum(s.volume_cbm for s in shipments) or 1.0
    total_packed_vol = sum(a.allocated_volume_cbm for a in result.assignments)
    total_avail_vol = sum(c.available_volume_cbm for c in containers) or 1.0

    unmatched_pct = (result.unmatched_volume_cbm / total_requested_vol) * 100.0
    utilization_pct = (total_packed_vol / total_avail_vol) * 100.0

    # Benchmark full container comparison: if trader booked standard 33 CBM box at base rate
    baseline_fcl_cost = sum(c.base_price_per_cbm * c.total_volume_cbm for c in containers) or 1.0
    cost_saving_pct = max(0.0, (1.0 - (result.total_cost / baseline_fcl_cost)) * 100.0)

    return {
        "algorithm": algorithm_name,
        "execution_time_ms": result.execution_time_ms,
        "utilization_pct": round(utilization_pct, 2),
        "unmatched_pct": round(unmatched_pct, 2),
        "total_cost": round(result.total_cost, 2),
        "cost_saving_pct": round(cost_saving_pct, 2),
        "total_assignments": len(result.assignments),
    }
