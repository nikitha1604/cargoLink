from app.matching.base import Assignment, BaseMatcher, ContainerItem, MatchResult, ShipmentItem
from app.matching.best_fit import BestFitMatcher
from app.matching.compatibility import check_co_loading_conflict, is_cargo_compatible
from app.matching.evaluator import evaluate_benchmark
from app.matching.ffd import FirstFitDecreasingMatcher
from app.matching.first_fit import FirstFitMatcher
from app.matching.ortools_optimal import ORToolsOptimalMatcher
from app.matching.weighted_score import WeightedScoreMatcher

MATCHER_REGISTRY = {
    "first_fit": FirstFitMatcher,
    "best_fit": BestFitMatcher,
    "first_fit_decreasing": FirstFitDecreasingMatcher,
    "weighted_score": WeightedScoreMatcher,
    "ortools_optimal": ORToolsOptimalMatcher,
}


def get_matcher(name: str = "weighted_score") -> BaseMatcher:
    cls = MATCHER_REGISTRY.get(name, WeightedScoreMatcher)
    return cls()
