import copy
from typing import Any, Dict, List
from app.matching import MATCHER_REGISTRY, evaluate_benchmark
from app.matching.base import ContainerItem, ShipmentItem


def run_benchmark_sweep(
    containers: List[ContainerItem],
    shipments: List[ShipmentItem],
    algorithms: List[str] | None = None,
    weights: Dict[str, float] | None = None,
) -> List[Dict[str, Any]]:
    """
    Executes multiple algorithms on identical container and shipment sets,
    ensuring a controlled scientific baseline.
    """
    if algorithms is None:
        algorithms = ["first_fit", "best_fit", "first_fit_decreasing", "weighted_score", "ortools_optimal"]

    results = []

    for algo_name in algorithms:
        if algo_name not in MATCHER_REGISTRY:
            continue

        matcher_instance = MATCHER_REGISTRY[algo_name]()

        # Deep-copy containers to preserve initial state for each algorithm run
        containers_copy = copy.deepcopy(containers)
        shipments_copy = copy.deepcopy(shipments)

        match_res = matcher_instance.match_batch(containers_copy, shipments_copy, weights)
        metrics = evaluate_benchmark(algo_name, match_res, containers, shipments)
        results.append(metrics)

    return results
