from typing import List, Set

INCOMPATIBLE_PAIRS: Set[frozenset] = {
    frozenset({"HAZARDOUS", "FOOD_GRADE"}),
    frozenset({"HAZARDOUS", "FRAGILE"}),
    frozenset({"HAZARDOUS", "LIQUIDS"}),
    frozenset({"FOOD_GRADE", "LIQUIDS"}),  # non-food liquids
}


def is_cargo_compatible(shipment_type: str, allowed_types: List[str]) -> bool:
    """Checks if shipment category is in container allowed types."""
    if not allowed_types:
        return True
    return shipment_type.upper() in [t.upper() for t in allowed_types]


def check_co_loading_conflict(type_a: str, type_b: str) -> bool:
    """Returns True if two cargo types have hazardous/food-grade segregation conflicts."""
    pair = frozenset({type_a.upper(), type_b.upper()})
    return pair in INCOMPATIBLE_PAIRS
